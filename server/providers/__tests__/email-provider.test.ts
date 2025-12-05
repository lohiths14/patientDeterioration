import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fc from 'fast-check';
import { EmailProvider, type EmailPayload } from '../email-provider';

describe('EmailProvider', () => {
  let provider: EmailProvider;

  beforeEach(() => {
    // Create provider in demo mode (no SMTP configured)
    provider = new EmailProvider({
      maxRetries: 3,
      baseRetryDelayMs: 10, // Use short delays for testing
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Basic Functionality', () => {
    it('should create provider instance', () => {
      expect(provider).toBeDefined();
    });

    it('should validate email addresses correctly', () => {
      expect(EmailProvider.isValidEmail('test@example.com')).toBe(true);
      expect(EmailProvider.isValidEmail('user.name@domain.org')).toBe(true);
      expect(EmailProvider.isValidEmail('invalid')).toBe(false);
      expect(EmailProvider.isValidEmail('invalid@')).toBe(false);
      expect(EmailProvider.isValidEmail('@domain.com')).toBe(false);
    });

    it('should build alert email payload with all required fields', () => {
      const payload = EmailProvider.buildAlertEmailPayload({
        to: 'nurse@hospital.com',
        priority: 'critical',
        alertType: 'Vital Sign Alert',
        patientName: 'John Doe',
        patientId: 'patient-123',
        roomNumber: '101A',
        message: 'Heart rate elevated',
      });

      expect(payload.to).toBe('nurse@hospital.com');
      expect(payload.priority).toBe('critical');
      expect(payload.alertType).toBe('Vital Sign Alert');
      expect(payload.patientName).toBe('John Doe');
      expect(payload.patientId).toBe('patient-123');
      expect(payload.roomNumber).toBe('101A');
      expect(payload.subject).toContain('CRITICAL');
      expect(payload.subject).toContain('John Doe');
    });
  });

  /**
   * **Feature: push-notifications, Property 2: Email delivery timing**
   * **Validates: Requirements 2.1**
   * 
   * Property: For any high or critical alert with email-subscribed users,
   * email notifications SHALL be sent within 30 seconds of alert generation.
   * 
   * Note: This test validates that the sendEmail method completes quickly
   * and returns timing information. Actual SMTP timing depends on external services.
   */
  describe('Property 2: Email delivery timing', () => {
    it('should send emails and return timing information within acceptable bounds', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate random email payload data
          fc.record({
            to: fc.emailAddress(),
            priority: fc.constantFrom('high', 'critical') as fc.Arbitrary<'high' | 'critical'>,
            alertType: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
            patientName: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
            patientId: fc.uuid(),
            roomNumber: fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
            message: fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
          }),
          async (payloadData) => {
            const payload: EmailPayload = {
              ...payloadData,
              subject: `Alert: ${payloadData.alertType}`,
            };

            const startTime = Date.now();
            const result = await provider.sendEmail(payload);
            const endTime = Date.now();
            const duration = endTime - startTime;

            // The send operation should complete quickly (local processing in demo mode)
            // In production with SMTP, this would still be < 30 seconds per requirement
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

    it('should complete email sending for all priority levels', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            to: fc.emailAddress(),
            priority: fc.constantFrom('low', 'medium', 'high', 'critical') as fc.Arbitrary<'low' | 'medium' | 'high' | 'critical'>,
            alertType: fc.constant('Test Alert'),
            patientName: fc.constant('Test Patient'),
            patientId: fc.uuid(),
            roomNumber: fc.constant('101'),
            message: fc.constant('Test message'),
          }),
          async (payloadData) => {
            const payload: EmailPayload = {
              ...payloadData,
              subject: `Alert: ${payloadData.alertType}`,
            };

            const result = await provider.sendEmail(payload);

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
   * **Feature: push-notifications, Property 5: Retry on delivery failure**
   * **Validates: Requirements 2.4**
   * 
   * Property: For any failed notification delivery (email), the system SHALL
   * retry up to 3 times with exponential backoff and log each failure.
   */
  describe('Property 5: Retry on delivery failure (email portion)', () => {
    it('should calculate exponential backoff delays correctly', async () => {
      await fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 10 }),
          fc.integer({ min: 100, max: 5000 }),
          (retryCount, baseDelay) => {
            const testProvider = new EmailProvider({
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
      const failingProvider = new EmailProvider({
        maxRetries: 3,
        baseRetryDelayMs: 1, // Very short delay for testing
      });

      // Mock the private attemptSend to simulate failures
      let attemptCount = 0;
      const originalAttemptSend = (failingProvider as any).attemptSend.bind(failingProvider);
      (failingProvider as any).attemptSend = async (payload: EmailPayload) => {
        attemptCount++;
        if (attemptCount <= 3) {
          throw new Error(`Simulated failure ${attemptCount}`);
        }
        return originalAttemptSend(payload);
      };

      await fc.assert(
        fc.asyncProperty(
          fc.record({
            to: fc.emailAddress(),
            priority: fc.constantFrom('high', 'critical') as fc.Arbitrary<'high' | 'critical'>,
            alertType: fc.constant('Test Alert'),
            patientName: fc.constant('Test Patient'),
            patientId: fc.uuid(),
            roomNumber: fc.constant('101'),
            message: fc.constant('Test message'),
          }),
          async (payloadData) => {
            attemptCount = 0; // Reset for each test

            const payload: EmailPayload = {
              ...payloadData,
              subject: `Alert: ${payloadData.alertType}`,
            };

            const result = await failingProvider.sendEmail(payload);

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
      const alwaysFailingProvider = new EmailProvider({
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
            to: fc.emailAddress(),
            priority: fc.constantFrom('high', 'critical') as fc.Arbitrary<'high' | 'critical'>,
            alertType: fc.constant('Test Alert'),
            patientName: fc.constant('Test Patient'),
            patientId: fc.uuid(),
            roomNumber: fc.constant('101'),
            message: fc.constant('Test message'),
          }),
          async (payloadData) => {
            attemptCount = 0; // Reset for each test

            const payload: EmailPayload = {
              ...payloadData,
              subject: `Alert: ${payloadData.alertType}`,
            };

            const result = await alwaysFailingProvider.sendEmail(payload);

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
      const successProvider = new EmailProvider({
        maxRetries: 3,
        baseRetryDelayMs: 1,
      });

      // Track attempts
      const originalAttemptSend = (successProvider as any).attemptSend.bind(successProvider);
      (successProvider as any).attemptSend = async (payload: EmailPayload) => {
        attemptCount++;
        return originalAttemptSend(payload);
      };

      await fc.assert(
        fc.asyncProperty(
          fc.record({
            to: fc.emailAddress(),
            priority: fc.constantFrom('low', 'medium', 'high', 'critical') as fc.Arbitrary<'low' | 'medium' | 'high' | 'critical'>,
            alertType: fc.constant('Test Alert'),
            patientName: fc.constant('Test Patient'),
            patientId: fc.uuid(),
            roomNumber: fc.constant('101'),
            message: fc.constant('Test message'),
          }),
          async (payloadData) => {
            attemptCount = 0;

            const payload: EmailPayload = {
              ...payloadData,
              subject: `Alert: ${payloadData.alertType}`,
            };

            const result = await successProvider.sendEmail(payload);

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
   * Helper function to escape HTML entities (mirrors the provider's escaping)
   */
  function escapeHtml(text: string): string {
    const htmlEntities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return text.replace(/[&<>"']/g, char => htmlEntities[char] || char);
  }

  /**
   * **Feature: push-notifications, Property 4: Notification content completeness (email portion)**
   * **Validates: Requirements 2.2, 2.3**
   * 
   * Property: For any email notification, the message SHALL include
   * alert priority, patient identifier, room number, and alert type.
   * The email SHALL use a professional HTML template with hospital branding.
   */
  describe('Property 4: Notification content completeness (email portion)', () => {
    it('should build HTML template with all required content', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            to: fc.emailAddress(),
            priority: fc.constantFrom('low', 'medium', 'high', 'critical') as fc.Arbitrary<'low' | 'medium' | 'high' | 'critical'>,
            // Use alphanumeric strings to avoid HTML escaping complexity in assertions
            alertType: fc.stringMatching(/^[a-zA-Z0-9 ]+$/).filter(s => s.trim().length > 0 && s.length <= 50),
            patientName: fc.stringMatching(/^[a-zA-Z0-9 ]+$/).filter(s => s.trim().length > 0 && s.length <= 100),
            patientId: fc.uuid(),
            roomNumber: fc.stringMatching(/^[a-zA-Z0-9]+$/).filter(s => s.trim().length > 0 && s.length <= 20),
            message: fc.stringMatching(/^[a-zA-Z0-9 .,!]+$/).filter(s => s.trim().length > 0 && s.length <= 500),
          }),
          (payloadData) => {
            const payload: EmailPayload = {
              ...payloadData,
              subject: `Alert: ${payloadData.alertType}`,
            };

            const html = provider.buildHtmlTemplate(payload);

            // Verify hospital branding (Requirements 2.3)
            expect(html).toContain('Hospital Alert System');
            expect(html).toContain('Patient Deterioration');

            // Verify patient information (Requirements 2.2)
            expect(html).toContain(payloadData.patientName);
            expect(html).toContain(payloadData.roomNumber);
            expect(html).toContain(payloadData.patientId);

            // Verify alert information
            expect(html).toContain(payloadData.alertType);
            expect(html).toContain(payloadData.priority.toUpperCase());

            // Verify it's valid HTML structure
            expect(html).toContain('<!DOCTYPE html>');
            expect(html).toContain('<html');
            expect(html).toContain('</html>');

            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should include vital signs when provided', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            to: fc.emailAddress(),
            priority: fc.constantFrom('high', 'critical') as fc.Arbitrary<'high' | 'critical'>,
            alertType: fc.constant('Vital Sign Alert'),
            patientName: fc.constant('Test Patient'),
            patientId: fc.uuid(),
            roomNumber: fc.constant('101'),
            message: fc.constant('Abnormal vitals detected'),
            subject: fc.constant('Alert'),
            vitalSigns: fc.record({
              heartRate: fc.integer({ min: 40, max: 200 }),
              bloodPressureSystolic: fc.integer({ min: 70, max: 200 }),
              bloodPressureDiastolic: fc.integer({ min: 40, max: 120 }),
              oxygenSaturation: fc.integer({ min: 70, max: 100 }),
              temperature: fc.float({ min: 35, max: 42, noNaN: true }),
              respiratoryRate: fc.integer({ min: 8, max: 40 }),
            }),
          }),
          (payload) => {
            const html = provider.buildHtmlTemplate(payload as EmailPayload);

            // Verify vital signs are included (Requirements 2.2)
            expect(html).toContain('Current Vital Signs');
            expect(html).toContain('Heart Rate');
            expect(html).toContain('Blood Pressure');
            expect(html).toContain('SpO2');
            expect(html).toContain('Temperature');
            expect(html).toContain('Respiratory Rate');

            // Verify actual values are present
            expect(html).toContain(String(payload.vitalSigns!.heartRate));
            expect(html).toContain(String(payload.vitalSigns!.oxygenSaturation));

            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should include recommended actions when provided', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            to: fc.emailAddress(),
            priority: fc.constantFrom('high', 'critical') as fc.Arbitrary<'high' | 'critical'>,
            alertType: fc.constant('Vital Sign Alert'),
            patientName: fc.constant('Test Patient'),
            patientId: fc.uuid(),
            roomNumber: fc.constant('101'),
            message: fc.constant('Abnormal vitals detected'),
            subject: fc.constant('Alert'),
            // Use alphanumeric strings to avoid HTML escaping complexity
            recommendedActions: fc.array(
              fc.stringMatching(/^[a-zA-Z0-9 .,]+$/).filter(s => s.trim().length >= 5 && s.length <= 100),
              { minLength: 1, maxLength: 5 }
            ),
          }),
          (payload) => {
            const html = provider.buildHtmlTemplate(payload as EmailPayload);

            // Verify recommended actions section (Requirements 2.2)
            expect(html).toContain('Recommended Actions');

            // Verify each action is present (no escaping needed for alphanumeric)
            for (const action of payload.recommendedActions!) {
              expect(html).toContain(action);
            }

            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should build subject line with priority and patient info', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            to: fc.emailAddress(),
            priority: fc.constantFrom('low', 'medium', 'high', 'critical') as fc.Arbitrary<'low' | 'medium' | 'high' | 'critical'>,
            alertType: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
            patientName: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
            patientId: fc.uuid(),
            roomNumber: fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
            message: fc.constant('Test message'),
          }),
          (payloadData) => {
            const payload = EmailProvider.buildAlertEmailPayload(payloadData);

            // Subject should contain priority
            expect(payload.subject.toUpperCase()).toContain(payloadData.priority.toUpperCase());

            // Subject should contain patient name
            expect(payload.subject).toContain(payloadData.patientName);

            // Subject should contain room number
            expect(payload.subject).toContain(payloadData.roomNumber);

            // Subject should have appropriate emoji
            if (payloadData.priority === 'critical') {
              expect(payload.subject).toContain('🚨');
            } else {
              expect(payload.subject).toContain('⚠️');
            }

            return true;
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
