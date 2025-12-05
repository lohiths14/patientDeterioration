import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fc from 'fast-check';
import { SMSProvider, type SMSPayload } from '../sms-provider';

describe('SMSProvider', () => {
  let provider: SMSProvider;

  beforeEach(() => {
    // Create provider in demo mode (no Twilio configured)
    provider = new SMSProvider({
      maxRetries: 3,
      baseRetryDelayMs: 10, // Use short delays for testing
      costPerMessage: 0.0075,
      budgetThreshold: 100,
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Basic Functionality', () => {
    it('should create provider instance', () => {
      expect(provider).toBeDefined();
    });

    it('should validate phone numbers correctly', () => {
      expect(SMSProvider.isValidPhoneNumber('+15551234567')).toBe(true);
      expect(SMSProvider.isValidPhoneNumber('+442071234567')).toBe(true);
      expect(SMSProvider.isValidPhoneNumber('+12025551234')).toBe(true);
      expect(SMSProvider.isValidPhoneNumber('5551234567')).toBe(false);
      expect(SMSProvider.isValidPhoneNumber('+1')).toBe(false);
      expect(SMSProvider.isValidPhoneNumber('invalid')).toBe(false);
    });

    it('should normalize phone numbers to E.164 format', () => {
      expect(SMSProvider.normalizePhoneNumber('5551234567')).toBe('+15551234567');
      expect(SMSProvider.normalizePhoneNumber('15551234567')).toBe('+15551234567');
      expect(SMSProvider.normalizePhoneNumber('+15551234567')).toBe('+15551234567');
      expect(SMSProvider.normalizePhoneNumber('(555) 123-4567')).toBe('+15551234567');
      expect(SMSProvider.normalizePhoneNumber('555-123-4567')).toBe('+15551234567');
      expect(SMSProvider.normalizePhoneNumber('123')).toBeNull(); // Too short
    });

    it('should build alert SMS payload with all required fields', () => {
      const payload = SMSProvider.buildAlertSMSPayload({
        to: '+15551234567',
        priority: 'critical',
        alertType: 'Vital Sign Alert',
        patientName: 'John Doe',
        patientId: 'patient-123',
        roomNumber: '101A',
        message: 'Heart rate elevated',
      });

      expect(payload.to).toBe('+15551234567');
      expect(payload.priority).toBe('critical');
      expect(payload.alertType).toBe('Vital Sign Alert');
      expect(payload.patientName).toBe('John Doe');
      expect(payload.patientId).toBe('patient-123');
      expect(payload.roomNumber).toBe('101A');
    });
  });


  /**
   * **Feature: push-notifications, Property 3: SMS delivery timing**
   * **Validates: Requirements 3.1**
   * 
   * Property: For any critical alert with SMS-subscribed users,
   * SMS notifications SHALL be sent within 10 seconds of alert generation.
   * 
   * Note: This test validates that the sendSMS method completes quickly
   * and returns timing information. Actual SMS gateway timing depends on external services.
   */
  describe('Property 3: SMS delivery timing', () => {
    it('should send SMS and return timing information within acceptable bounds', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate random SMS payload data with valid E.164 phone numbers
          fc.record({
            to: fc.stringMatching(/^\+1[2-9]\d{9}$/), // Valid US E.164 format
            priority: fc.constantFrom('critical') as fc.Arbitrary<'critical'>,
            alertType: fc.string({ minLength: 1, maxLength: 30 }).filter(s => s.trim().length > 0),
            patientName: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
            patientId: fc.uuid(),
            roomNumber: fc.string({ minLength: 1, maxLength: 10 }).filter(s => s.trim().length > 0),
            message: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          }),
          async (payloadData) => {
            const payload: SMSPayload = payloadData;

            const startTime = Date.now();
            const result = await provider.sendSMS(payload);
            const endTime = Date.now();
            const duration = endTime - startTime;

            // The send operation should complete quickly (local processing in demo mode)
            // In production with Twilio, this would still be < 10 seconds per requirement
            expect(duration).toBeLessThan(1000); // 1 second for demo mode

            // Result should include timing information when successful
            if (result.success) {
              expect(result.sentAt).toBeDefined();
              expect(result.sentAt instanceof Date).toBe(true);
              expect(result.messageId).toBeDefined();
            }

            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should complete SMS sending for all priority levels', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            to: fc.stringMatching(/^\+1[2-9]\d{9}$/),
            priority: fc.constantFrom('low', 'medium', 'high', 'critical') as fc.Arbitrary<'low' | 'medium' | 'high' | 'critical'>,
            alertType: fc.constant('Test Alert'),
            patientName: fc.constant('Test Patient'),
            patientId: fc.uuid(),
            roomNumber: fc.constant('101'),
            message: fc.constant('Test message'),
          }),
          async (payloadData) => {
            const payload: SMSPayload = payloadData;

            const result = await provider.sendSMS(payload);

            // In demo mode, all sends should succeed
            expect(result.success).toBe(true);
            expect(result.retryCount).toBe(0);

            return true;
          }
        ),
        { numRuns: 100 }
      );
    });
  });


  /**
   * **Feature: push-notifications, Property 5: Retry on delivery failure (SMS portion)**
   * **Validates: Requirements 3.3**
   * 
   * Property: For any failed notification delivery (SMS), the system SHALL
   * retry up to 3 times with exponential backoff and log each failure.
   */
  describe('Property 5: Retry on delivery failure (SMS portion)', () => {
    it('should calculate exponential backoff delays correctly', async () => {
      await fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 10 }),
          fc.integer({ min: 100, max: 5000 }),
          (retryCount, baseDelay) => {
            const testProvider = new SMSProvider({
              baseRetryDelayMs: baseDelay,
              maxRetries: 3,
            });

            const delay = testProvider.calculateBackoffDelay(retryCount);
            const expectedDelay = baseDelay * Math.pow(2, retryCount);

            expect(delay).toBe(expectedDelay);

            // Verify exponential growth
            if (retryCount > 0) {
              const previousDelay = testProvider.calculateBackoffDelay(retryCount - 1);
              expect(delay).toBe(previousDelay * 2);
            }

            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should retry failed sends up to maxRetries times', async () => {
      // Create a provider that will fail sends
      const failingProvider = new SMSProvider({
        maxRetries: 3,
        baseRetryDelayMs: 1, // Very short delay for testing
      });

      // Mock the private attemptSend to simulate failures
      let attemptCount = 0;
      const originalAttemptSend = (failingProvider as any).attemptSend.bind(failingProvider);
      (failingProvider as any).attemptSend = async (payload: SMSPayload) => {
        attemptCount++;
        if (attemptCount <= 3) {
          throw new Error(`Simulated failure ${attemptCount}`);
        }
        return originalAttemptSend(payload);
      };

      await fc.assert(
        fc.asyncProperty(
          fc.record({
            to: fc.stringMatching(/^\+1[2-9]\d{9}$/),
            priority: fc.constantFrom('critical') as fc.Arbitrary<'critical'>,
            alertType: fc.constant('Test Alert'),
            patientName: fc.constant('Test Patient'),
            patientId: fc.uuid(),
            roomNumber: fc.constant('101'),
            message: fc.constant('Test message'),
          }),
          async (payloadData) => {
            attemptCount = 0; // Reset for each test

            const payload: SMSPayload = payloadData;

            const result = await failingProvider.sendSMS(payload);

            // Should succeed on 4th attempt (after 3 retries)
            expect(result.success).toBe(true);
            expect(attemptCount).toBe(4); // Initial + 3 retries

            return true;
          }
        ),
        { numRuns: 10 } // Fewer runs since we're testing retry behavior
      );
    });

    it('should return failure after exhausting all retries', async () => {
      // Create a provider that always fails
      const alwaysFailingProvider = new SMSProvider({
        maxRetries: 3,
        baseRetryDelayMs: 1, // Very short delay for testing
      });

      // Mock to always fail
      let attemptCount = 0;
      (alwaysFailingProvider as any).attemptSend = async () => {
        attemptCount++;
        throw new Error('Permanent failure');
      };

      await fc.assert(
        fc.asyncProperty(
          fc.record({
            to: fc.stringMatching(/^\+1[2-9]\d{9}$/),
            priority: fc.constantFrom('critical') as fc.Arbitrary<'critical'>,
            alertType: fc.constant('Test Alert'),
            patientName: fc.constant('Test Patient'),
            patientId: fc.uuid(),
            roomNumber: fc.constant('101'),
            message: fc.constant('Test message'),
          }),
          async (payloadData) => {
            attemptCount = 0; // Reset for each test

            const payload: SMSPayload = payloadData;

            const result = await alwaysFailingProvider.sendSMS(payload);

            // Should fail after all retries exhausted
            expect(result.success).toBe(false);
            expect(result.error).toBeDefined();
            expect(result.retryCount).toBe(3); // maxRetries
            expect(attemptCount).toBe(4); // Initial + 3 retries

            return true;
          }
        ),
        { numRuns: 10 }
      );
    });

    it('should not retry on successful send', async () => {
      let attemptCount = 0;
      const successProvider = new SMSProvider({
        maxRetries: 3,
        baseRetryDelayMs: 1,
      });

      // Track attempts
      const originalAttemptSend = (successProvider as any).attemptSend.bind(successProvider);
      (successProvider as any).attemptSend = async (payload: SMSPayload) => {
        attemptCount++;
        return originalAttemptSend(payload);
      };

      await fc.assert(
        fc.asyncProperty(
          fc.record({
            to: fc.stringMatching(/^\+1[2-9]\d{9}$/),
            priority: fc.constantFrom('low', 'medium', 'high', 'critical') as fc.Arbitrary<'low' | 'medium' | 'high' | 'critical'>,
            alertType: fc.constant('Test Alert'),
            patientName: fc.constant('Test Patient'),
            patientId: fc.uuid(),
            roomNumber: fc.constant('101'),
            message: fc.constant('Test message'),
          }),
          async (payloadData) => {
            attemptCount = 0;

            const payload: SMSPayload = payloadData;

            const result = await successProvider.sendSMS(payload);

            // Should succeed on first attempt with no retries
            expect(result.success).toBe(true);
            expect(result.retryCount).toBe(0);
            expect(attemptCount).toBe(1);

            return true;
          }
        ),
        { numRuns: 50 }
      );
    });
  });


  /**
   * SMS Content and Cost Tracking Tests
   * Additional tests for SMS-specific functionality
   */
  describe('SMS Content and Cost Tracking', () => {
    it('should build concise SMS body with required content', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            to: fc.stringMatching(/^\+1[2-9]\d{9}$/),
            priority: fc.constantFrom('low', 'medium', 'high', 'critical') as fc.Arbitrary<'low' | 'medium' | 'high' | 'critical'>,
            // Use alphanumeric strings to keep SMS concise
            alertType: fc.stringMatching(/^[a-zA-Z0-9 ]+$/).filter(s => s.trim().length > 0 && s.length <= 20),
            patientName: fc.stringMatching(/^[a-zA-Z0-9 ]+$/).filter(s => s.trim().length > 0 && s.length <= 30),
            patientId: fc.uuid(),
            roomNumber: fc.stringMatching(/^[a-zA-Z0-9]+$/).filter(s => s.trim().length > 0 && s.length <= 10),
            message: fc.stringMatching(/^[a-zA-Z0-9 .,!]+$/).filter(s => s.trim().length > 0 && s.length <= 50),
          }),
          (payloadData) => {
            const payload: SMSPayload = payloadData;
            const smsBody = provider.buildSMSBody(payload);

            // Verify required content (Requirements 3.2)
            expect(smsBody).toContain(payloadData.patientName);
            expect(smsBody).toContain(payloadData.roomNumber);
            expect(smsBody).toContain(payloadData.alertType);
            expect(smsBody.toUpperCase()).toContain(payloadData.priority.toUpperCase());

            // Verify SMS is concise (160 char limit)
            expect(smsBody.length).toBeLessThanOrEqual(160);

            // Verify appropriate emoji for priority
            if (payloadData.priority === 'critical') {
              expect(smsBody).toContain('🚨');
            } else {
              expect(smsBody).toContain('⚠️');
            }

            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should track costs and trigger budget alert when threshold exceeded', async () => {
      const budgetThreshold = 0.05; // Very low threshold for testing
      const costPerMessage = 0.0075;
      
      const costTrackingProvider = new SMSProvider({
        maxRetries: 3,
        baseRetryDelayMs: 1,
        costPerMessage,
        budgetThreshold,
      });

      let budgetAlertTriggered = false;
      costTrackingProvider.onBudgetAlert(() => {
        budgetAlertTriggered = true;
      });

      // Send enough messages to exceed budget
      const messagesNeeded = Math.ceil(budgetThreshold / costPerMessage) + 1;

      for (let i = 0; i < messagesNeeded; i++) {
        await costTrackingProvider.sendSMS({
          to: '+15551234567',
          priority: 'critical',
          alertType: 'Test',
          patientName: 'Test',
          patientId: 'test-id',
          roomNumber: '101',
          message: 'Test',
        });
      }

      // Verify budget alert was triggered (Requirements 3.4)
      expect(budgetAlertTriggered).toBe(true);

      const tracker = costTrackingProvider.getCostTracker();
      expect(tracker.budgetExceeded).toBe(true);
      expect(tracker.totalCost).toBeGreaterThanOrEqual(budgetThreshold);
      expect(tracker.messageCount).toBe(messagesNeeded);
    });

    it('should reset cost tracker correctly', () => {
      // Send some messages first
      provider.sendSMS({
        to: '+15551234567',
        priority: 'critical',
        alertType: 'Test',
        patientName: 'Test',
        patientId: 'test-id',
        roomNumber: '101',
        message: 'Test',
      });

      // Reset tracker
      provider.resetCostTracker();

      const tracker = provider.getCostTracker();
      expect(tracker.totalCost).toBe(0);
      expect(tracker.messageCount).toBe(0);
      expect(tracker.budgetExceeded).toBe(false);
    });
  });
});
