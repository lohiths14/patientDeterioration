import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fc from 'fast-check';
import { WebPushProvider, type PushPayload } from '../web-push-provider';

// Mock web-push module
vi.mock('web-push', () => ({
  default: {
    setVapidDetails: vi.fn(),
    sendNotification: vi.fn(),
  },
}));

// Mock database
vi.mock('../../db', () => ({
  db: null, // Use in-memory mode for tests
}));

describe('WebPushProvider', () => {
  let provider: WebPushProvider;
  let webpush: any;

  beforeEach(async () => {
    vi.resetModules();
    
    // Set up VAPID keys for testing
    process.env.VITE_VAPID_PUBLIC_KEY = 'BNbxGYNMhEIi9zrneh7mqV4oUanjLUK3m-jS1Laf5_x5kPbzQTU-KJYpJPqVNyJBPzPqq4PpNS0Iy8YpKRVcvvQ';
    process.env.VAPID_PRIVATE_KEY = 'test-private-key-for-testing-purposes-only';
    process.env.VAPID_SUBJECT = 'mailto:test@hospital.com';

    // Get fresh mock
    webpush = (await import('web-push')).default;
    
    // Create provider instance
    provider = new WebPushProvider();
  });

  afterEach(() => {
    vi.clearAllMocks();
    delete process.env.VITE_VAPID_PUBLIC_KEY;
    delete process.env.VAPID_PRIVATE_KEY;
    delete process.env.VAPID_SUBJECT;
  });

  describe('Basic Functionality', () => {
    it('should return VAPID public key', () => {
      const publicKey = provider.getVapidPublicKey();
      expect(publicKey).toBe(process.env.VITE_VAPID_PUBLIC_KEY);
    });

    it('should subscribe a user and return subscription ID', async () => {
      const userId = 1;
      const subscription = {
        endpoint: 'https://push.example.com/test-endpoint',
        keys: {
          p256dh: 'test-p256dh-key',
          auth: 'test-auth-key',
        },
      };

      const subscriptionId = await provider.subscribe(userId, subscription);
      
      expect(subscriptionId).toBeDefined();
      expect(typeof subscriptionId).toBe('string');
      expect(subscriptionId.length).toBeGreaterThan(0);
    });

    it('should unsubscribe a user', async () => {
      const userId = 1;
      const subscription = {
        endpoint: 'https://push.example.com/test-endpoint-unsub',
        keys: {
          p256dh: 'test-p256dh-key',
          auth: 'test-auth-key',
        },
      };

      await provider.subscribe(userId, subscription);
      const result = await provider.unsubscribe(userId);
      
      expect(result).toBe(true);
    });

    it('should get user subscriptions', async () => {
      const userId = 2;
      const subscription = {
        endpoint: 'https://push.example.com/test-endpoint-get',
        keys: {
          p256dh: 'test-p256dh-key',
          auth: 'test-auth-key',
        },
      };

      await provider.subscribe(userId, subscription);
      const subscriptions = await provider.getUserSubscriptions(userId);
      
      expect(subscriptions.length).toBe(1);
      expect(subscriptions[0].endpoint).toBe(subscription.endpoint);
    });
  });

  /**
   * **Feature: push-notifications, Property 1: Web push delivery timing**
   * **Validates: Requirements 1.1**
   * 
   * Property: For any critical alert with subscribed users, web push notifications
   * SHALL be sent within 5 seconds of alert generation.
   * 
   * Note: This test validates that the sendPush method completes quickly and
   * returns timing information. Actual network timing depends on external services.
   */
  describe('Property 1: Web push delivery timing', () => {
    it('should send push notifications and return timing information', async () => {
      // Mock successful send
      webpush.sendNotification.mockResolvedValue({ statusCode: 201 });

      await fc.assert(
        fc.asyncProperty(
          // Generate random subscription data
          fc.record({
            endpoint: fc.webUrl(),
            p256dh: fc.base64String({ minLength: 20, maxLength: 100 }),
            auth: fc.base64String({ minLength: 10, maxLength: 30 }),
          }),
          // Generate random payload
          fc.record({
            title: fc.string({ minLength: 1, maxLength: 100 }),
            body: fc.string({ minLength: 1, maxLength: 500 }),
          }),
          async (subscription, payloadData) => {
            const payload: PushPayload = {
              title: payloadData.title,
              body: payloadData.body,
              data: {
                priority: 'critical',
                alertType: 'Vital Sign Alert',
              },
            };

            const startTime = Date.now();
            const result = await provider.sendPush(subscription, payload);
            const endTime = Date.now();
            const duration = endTime - startTime;

            // The send operation should complete quickly (local processing)
            // Actual network timing is mocked, but local processing should be < 100ms
            expect(duration).toBeLessThan(100);

            // Result should include timing information when successful
            if (result.success) {
              expect(result.sentAt).toBeDefined();
              expect(result.sentAt instanceof Date).toBe(true);
            }

            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle send failures gracefully without blocking', async () => {
      // Mock failed send
      webpush.sendNotification.mockRejectedValue(new Error('Network error'));

      await fc.assert(
        fc.asyncProperty(
          fc.record({
            endpoint: fc.webUrl(),
            p256dh: fc.base64String({ minLength: 20, maxLength: 100 }),
            auth: fc.base64String({ minLength: 10, maxLength: 30 }),
          }),
          async (subscription) => {
            const payload: PushPayload = {
              title: 'Test Alert',
              body: 'Test message',
            };

            const startTime = Date.now();
            const result = await provider.sendPush(subscription, payload);
            const endTime = Date.now();
            const duration = endTime - startTime;

            // Even failures should complete quickly
            expect(duration).toBeLessThan(100);
            expect(result.success).toBe(false);
            expect(result.error).toBeDefined();

            return true;
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  /**
   * **Feature: push-notifications, Property 4: Notification content completeness**
   * **Validates: Requirements 1.2**
   * 
   * Property: For any notification (push), the message SHALL include
   * alert priority, patient identifier, and alert type.
   */
  describe('Property 4: Notification content completeness (push portion)', () => {
    it('should build alert payload with all required fields', async () => {
      await fc.assert(
        fc.property(
          // Generate random alert data
          fc.record({
            priority: fc.constantFrom('low', 'medium', 'high', 'critical'),
            patientName: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
            roomNumber: fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
            alertType: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
            alertId: fc.uuid(),
            patientId: fc.uuid(),
            message: fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
          }),
          (alertData) => {
            const payload = WebPushProvider.buildAlertPayload(alertData);

            // Verify all required fields are present
            // Requirements 1.2: includes alert priority, patient name, room number, and alert type
            
            // Title should contain alert type and patient name
            expect(payload.title).toContain(alertData.alertType);
            expect(payload.title).toContain(alertData.patientName);

            // Body should contain room number
            expect(payload.body).toContain(alertData.roomNumber);

            // Data should contain all identifiers
            expect(payload.data).toBeDefined();
            expect(payload.data!.priority).toBe(alertData.priority);
            expect(payload.data!.patientId).toBe(alertData.patientId);
            expect(payload.data!.patientName).toBe(alertData.patientName);
            expect(payload.data!.roomNumber).toBe(alertData.roomNumber);
            expect(payload.data!.alertType).toBe(alertData.alertType);
            expect(payload.data!.alertId).toBe(alertData.alertId);

            // URL should point to patient detail page
            expect(payload.data!.url).toBe(`/patient/${alertData.patientId}`);

            // Actions should be present
            expect(payload.actions).toBeDefined();
            expect(payload.actions!.length).toBeGreaterThan(0);

            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should set requireInteraction for critical alerts only', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            priority: fc.constantFrom('low', 'medium', 'high', 'critical'),
            patientName: fc.constant('Test Patient'),
            roomNumber: fc.constant('101'),
            alertType: fc.constant('Vital Sign Alert'),
            alertId: fc.uuid(),
            patientId: fc.uuid(),
            message: fc.constant('Test message'),
          }),
          (alertData) => {
            const payload = WebPushProvider.buildAlertPayload(alertData);

            // Critical alerts should require interaction
            if (alertData.priority === 'critical') {
              expect(payload.requireInteraction).toBe(true);
            } else {
              expect(payload.requireInteraction).toBe(false);
            }

            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should include appropriate icon for alert priority', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            priority: fc.constantFrom('low', 'medium', 'high', 'critical'),
            patientName: fc.constant('Test Patient'),
            roomNumber: fc.constant('101'),
            alertType: fc.constant('Vital Sign Alert'),
            alertId: fc.uuid(),
            patientId: fc.uuid(),
            message: fc.constant('Test message'),
          }),
          (alertData) => {
            const payload = WebPushProvider.buildAlertPayload(alertData);

            // Title should have appropriate emoji indicator
            if (alertData.priority === 'critical') {
              expect(payload.title).toContain('🚨');
            } else {
              expect(payload.title).toContain('⚠️');
            }

            return true;
          }
        ),
        { numRuns: 100 }
      );
    });
  });

});
