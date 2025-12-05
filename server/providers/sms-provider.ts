import { randomUUID } from 'crypto';

/**
 * SMS notification payload structure
 * Validates: Requirements 3.2 - includes concise message with patient identifier and alert type
 */
export interface SMSPayload {
  to: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  alertType: string;
  patientId: string;
  patientName: string;
  roomNumber: string;
  message: string;
  alertId?: string;
}

/**
 * Result of an SMS send operation
 */
export interface SMSSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
  sentAt?: Date;
  retryCount: number;
  cost?: number;
}

/**
 * SMS provider configuration
 */
export interface SMSProviderConfig {
  accountSid?: string;
  authToken?: string;
  fromNumber: string;
  maxRetries: number;
  baseRetryDelayMs: number;
  costPerMessage: number;
  budgetThreshold: number;
}

/**
 * Cost tracking for SMS messages
 */
export interface SMSCostTracker {
  totalCost: number;
  messageCount: number;
  lastResetDate: Date;
  budgetExceeded: boolean;
}

/**
 * Default configuration
 */
const DEFAULT_CONFIG: SMSProviderConfig = {
  accountSid: process.env.TWILIO_ACCOUNT_SID,
  authToken: process.env.TWILIO_AUTH_TOKEN,
  fromNumber: process.env.TWILIO_FROM_NUMBER || '+15551234567',
  maxRetries: 3,
  baseRetryDelayMs: 1000,
  costPerMessage: 0.0075, // Average SMS cost
  budgetThreshold: parseFloat(process.env.SMS_BUDGET_THRESHOLD || '100'),
};


/**
 * SMSProvider handles SMS notification delivery via Twilio (stub implementation)
 * Implements Requirements 3.1, 3.2, 3.3, 3.4 for SMS notification delivery
 */
export class SMSProvider {
  private config: SMSProviderConfig;
  private isConfigured: boolean = false;
  private costTracker: SMSCostTracker;
  private budgetAlertCallback?: (tracker: SMSCostTracker) => void;

  constructor(config: Partial<SMSProviderConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.costTracker = {
      totalCost: 0,
      messageCount: 0,
      lastResetDate: new Date(),
      budgetExceeded: false,
    };
    this.configure();
  }

  /**
   * Configure the SMS provider (Twilio stub)
   */
  private configure(): void {
    if (this.config.accountSid && this.config.authToken) {
      this.isConfigured = true;
      console.log('[SMSProvider] Twilio configured successfully');
    } else {
      console.warn('[SMSProvider] Twilio not configured - SMS will be logged only');
      this.isConfigured = false;
    }
  }

  /**
   * Check if the provider is properly configured
   */
  isReady(): boolean {
    return this.isConfigured;
  }

  /**
   * Set callback for budget threshold alerts
   * Validates: Requirements 3.4 - alert administrators when costs exceed budget
   */
  onBudgetAlert(callback: (tracker: SMSCostTracker) => void): void {
    this.budgetAlertCallback = callback;
  }

  /**
   * Get current cost tracking information
   */
  getCostTracker(): SMSCostTracker {
    return { ...this.costTracker };
  }

  /**
   * Reset cost tracker (typically called monthly)
   */
  resetCostTracker(): void {
    this.costTracker = {
      totalCost: 0,
      messageCount: 0,
      lastResetDate: new Date(),
      budgetExceeded: false,
    };
    console.log('[SMSProvider] Cost tracker reset');
  }

  /**
   * Calculate exponential backoff delay
   * Validates: Requirements 3.3 - retry with backoff
   */
  calculateBackoffDelay(retryCount: number): number {
    return this.config.baseRetryDelayMs * Math.pow(2, retryCount);
  }

  /**
   * Sleep for a specified duration
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Track SMS cost and check budget threshold
   * Validates: Requirements 3.4 - alert when costs exceed budget
   */
  private trackCost(): void {
    this.costTracker.messageCount++;
    this.costTracker.totalCost += this.config.costPerMessage;

    if (this.costTracker.totalCost >= this.config.budgetThreshold && !this.costTracker.budgetExceeded) {
      this.costTracker.budgetExceeded = true;
      console.warn(`[SMSProvider] Budget threshold exceeded: $${this.costTracker.totalCost.toFixed(2)} >= $${this.config.budgetThreshold}`);
      
      if (this.budgetAlertCallback) {
        this.budgetAlertCallback(this.costTracker);
      }
    }
  }


  /**
   * Send SMS with retry logic
   * Validates: Requirements 3.1 - sends within 10 seconds
   * Validates: Requirements 3.3 - retry and log failures
   */
  async sendSMS(payload: SMSPayload): Promise<SMSSendResult> {
    let lastError: string | undefined;
    let retryCount = 0;

    while (retryCount <= this.config.maxRetries) {
      try {
        const result = await this.attemptSend(payload);
        
        if (result.success) {
          this.trackCost();
          return {
            ...result,
            retryCount,
            cost: this.config.costPerMessage,
          };
        }

        lastError = result.error;
        console.error(`[SMSProvider] Send attempt ${retryCount + 1} failed:`, lastError);
      } catch (error: any) {
        lastError = error.message || 'Unknown error';
        console.error(`[SMSProvider] Send attempt ${retryCount + 1} failed:`, lastError);
      }

      // If we haven't exhausted retries, wait with exponential backoff
      if (retryCount < this.config.maxRetries) {
        const delay = this.calculateBackoffDelay(retryCount);
        console.log(`[SMSProvider] Retrying in ${delay}ms (attempt ${retryCount + 2}/${this.config.maxRetries + 1})`);
        await this.sleep(delay);
      }

      retryCount++;
    }

    // All retries exhausted
    console.error(`[SMSProvider] All ${this.config.maxRetries + 1} attempts failed for SMS to ${payload.to}`);
    return {
      success: false,
      error: lastError || 'Max retries exceeded',
      retryCount: this.config.maxRetries,
    };
  }

  /**
   * Attempt to send a single SMS via Twilio (stub)
   */
  private async attemptSend(payload: SMSPayload): Promise<SMSSendResult> {
    const messageId = randomUUID();
    const sentAt = new Date();
    const smsBody = this.buildSMSBody(payload);

    if (!this.isConfigured) {
      // Demo mode: log the SMS instead of sending
      console.log(`[SMSProvider] Demo mode - would send SMS:`, {
        to: payload.to,
        from: this.config.fromNumber,
        body: smsBody,
        messageId,
      });

      return {
        success: true,
        messageId,
        sentAt,
        retryCount: 0,
      };
    }

    // In production, this would use Twilio SDK
    // For now, simulate sending
    console.log(`[SMSProvider] Sending SMS to ${payload.to}:`, {
      from: this.config.fromNumber,
      body: smsBody,
      messageId,
    });

    // Simulate Twilio API call
    // In production: const message = await twilioClient.messages.create({...})
    return {
      success: true,
      messageId,
      sentAt,
      retryCount: 0,
    };
  }

  /**
   * Build concise SMS message body
   * Validates: Requirements 3.2 - concise message with patient identifier and alert type
   */
  buildSMSBody(payload: SMSPayload): string {
    const priorityEmoji = payload.priority === 'critical' ? '🚨' : '⚠️';
    const priorityLabel = payload.priority.toUpperCase();
    
    // Keep SMS concise (160 char limit for single SMS)
    const body = `${priorityEmoji} ${priorityLabel}: ${payload.alertType}\nPatient: ${payload.patientName}\nRoom: ${payload.roomNumber}\n${payload.message}`;
    
    // Truncate if too long
    if (body.length > 160) {
      return body.substring(0, 157) + '...';
    }
    
    return body;
  }


  /**
   * Build an SMS payload from alert data
   * Validates: Requirements 3.2 - includes patient identifier and alert type
   */
  static buildAlertSMSPayload(params: {
    to: string;
    priority: 'low' | 'medium' | 'high' | 'critical';
    alertType: string;
    patientName: string;
    patientId: string;
    roomNumber: string;
    message: string;
    alertId?: string;
  }): SMSPayload {
    return {
      to: params.to,
      priority: params.priority,
      alertType: params.alertType,
      patientId: params.patientId,
      patientName: params.patientName,
      roomNumber: params.roomNumber,
      message: params.message,
      alertId: params.alertId,
    };
  }

  /**
   * Validate phone number format (E.164)
   */
  static isValidPhoneNumber(phoneNumber: string): boolean {
    // E.164 format: +[country code][number], 8-15 digits total
    const e164Regex = /^\+[1-9]\d{7,14}$/;
    return e164Regex.test(phoneNumber);
  }

  /**
   * Normalize phone number to E.164 format
   */
  static normalizePhoneNumber(phoneNumber: string): string | null {
    // Remove all non-digit characters except leading +
    let normalized = phoneNumber.replace(/[^\d+]/g, '');
    
    // If no + prefix, assume US number and add +1
    if (!normalized.startsWith('+')) {
      // Remove leading 1 if present (US country code without +)
      if (normalized.startsWith('1') && normalized.length === 11) {
        normalized = '+' + normalized;
      } else if (normalized.length === 10) {
        normalized = '+1' + normalized;
      } else {
        return null; // Invalid format
      }
    }
    
    return SMSProvider.isValidPhoneNumber(normalized) ? normalized : null;
  }
}

// Export singleton instance
export const smsProvider = new SMSProvider();
