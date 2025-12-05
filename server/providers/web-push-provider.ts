import webpush from 'web-push';
import { db } from '../db';
import { pushSubscriptions, type PushSubscription as PushSubscriptionType } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';

// In-memory store for demo mode when database is not available
const inMemorySubscriptions = new Map<string, {
  id: string;
  userId: number;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string;
  createdAt: Date;
}>();

/**
 * Push notification payload structure
 * Validates: Requirements 1.2 - includes alert priority, patient name, room number, and alert type
 */
export interface PushPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: {
    alertId?: string;
    patientId?: string;
    patientName?: string;
    roomNumber?: string;
    priority?: string;
    alertType?: string;
    url?: string;
  };
  actions?: Array<{ action: string; title: string }>;
  requireInteraction?: boolean;
}

/**
 * Push subscription JSON structure from browser
 */
export interface PushSubscriptionJSON {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

/**
 * Result of a push notification send operation
 */
export interface PushSendResult {
  success: boolean;
  subscriptionId?: string;
  error?: string;
  sentAt?: Date;
}

/**
 * WebPushProvider handles web push notification delivery
 * Implements Requirements 1.1, 1.2 for push notification delivery
 */
export class WebPushProvider {
  private vapidPublicKey: string;
  private vapidPrivateKey: string;
  private vapidSubject: string;
  private isConfigured: boolean = false;

  constructor() {
    this.vapidPublicKey = process.env.VITE_VAPID_PUBLIC_KEY || '';
    this.vapidPrivateKey = process.env.VAPID_PRIVATE_KEY || '';
    this.vapidSubject = process.env.VAPID_SUBJECT || 'mailto:admin@hospital.com';

    this.configure();
  }

  /**
   * Configure VAPID keys for web push
   */
  private configure(): void {
    if (this.vapidPublicKey && this.vapidPrivateKey) {
      try {
        webpush.setVapidDetails(
          this.vapidSubject,
          this.vapidPublicKey,
          this.vapidPrivateKey
        );
        this.isConfigured = true;
        console.log('[WebPushProvider] VAPID configured successfully');
      } catch (error) {
        console.error('[WebPushProvider] Failed to configure VAPID:', error);
        this.isConfigured = false;
      }
    } else {
      console.warn('[WebPushProvider] VAPID keys not configured - push notifications disabled');
      this.isConfigured = false;
    }
  }

  /**
   * Get the VAPID public key for client subscription
   */
  getVapidPublicKey(): string {
    return this.vapidPublicKey;
  }

  /**
   * Check if the provider is properly configured
   */
  isReady(): boolean {
    return this.isConfigured;
  }

  /**
   * Subscribe a user to push notifications
   * Stores subscription in database for persistence (or in-memory for demo mode)
   */
  async subscribe(
    userId: number,
    subscription: PushSubscriptionJSON,
    userAgent?: string
  ): Promise<string> {
    const id = randomUUID();

    if (!db) {
      // Demo mode: use in-memory storage
      const existingKey = Array.from(inMemorySubscriptions.entries())
        .find(([_, sub]) => sub.endpoint === subscription.endpoint)?.[0];

      if (existingKey) {
        const existing = inMemorySubscriptions.get(existingKey)!;
        existing.userId = userId;
        existing.p256dh = subscription.keys.p256dh;
        existing.auth = subscription.keys.auth;
        existing.userAgent = userAgent;
        console.log(`[WebPushProvider] Updated subscription for user ${userId} (demo mode)`);
        return existing.id;
      }

      inMemorySubscriptions.set(id, {
        id,
        userId,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        userAgent,
        createdAt: new Date(),
      });

      console.log(`[WebPushProvider] User ${userId} subscribed to push notifications (demo mode)`);
      return id;
    }

    // Check if subscription already exists for this endpoint
    const existing = await db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.endpoint, subscription.endpoint))
      .limit(1);

    if (existing.length > 0) {
      // Update existing subscription
      await db
        .update(pushSubscriptions)
        .set({
          userId,
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
          userAgent,
        })
        .where(eq(pushSubscriptions.endpoint, subscription.endpoint));

      console.log(`[WebPushProvider] Updated subscription for user ${userId}`);
      return existing[0].id;
    }

    // Create new subscription
    await db.insert(pushSubscriptions).values({
      id,
      userId,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
      userAgent,
    });

    console.log(`[WebPushProvider] User ${userId} subscribed to push notifications`);
    return id;
  }

  /**
   * Unsubscribe a user from push notifications
   */
  async unsubscribe(userId: number, endpoint?: string): Promise<boolean> {
    try {
      if (!db) {
        // Demo mode: use in-memory storage
        if (endpoint) {
          const keyToDelete = Array.from(inMemorySubscriptions.entries())
            .find(([_, sub]) => sub.endpoint === endpoint)?.[0];
          if (keyToDelete) {
            inMemorySubscriptions.delete(keyToDelete);
          }
        } else {
          Array.from(inMemorySubscriptions.entries())
            .filter(([_, sub]) => sub.userId === userId)
            .forEach(([key]) => inMemorySubscriptions.delete(key));
        }
        console.log(`[WebPushProvider] User ${userId} unsubscribed from push notifications (demo mode)`);
        return true;
      }

      if (endpoint) {
        // Remove specific subscription
        await db
          .delete(pushSubscriptions)
          .where(eq(pushSubscriptions.endpoint, endpoint));
      } else {
        // Remove all subscriptions for user
        await db
          .delete(pushSubscriptions)
          .where(eq(pushSubscriptions.userId, userId));
      }

      console.log(`[WebPushProvider] User ${userId} unsubscribed from push notifications`);
      return true;
    } catch (error) {
      console.error(`[WebPushProvider] Failed to unsubscribe user ${userId}:`, error);
      return false;
    }
  }

  /**
   * Get all subscriptions for a user
   */
  async getUserSubscriptions(userId: number) {
    if (!db) {
      // Demo mode: use in-memory storage
      return Array.from(inMemorySubscriptions.values())
        .filter(sub => sub.userId === userId);
    }

    return db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, userId));
  }

  /**
   * Send push notification to a specific subscription
   * Validates: Requirements 1.1 - sends within timing constraints
   */
  async sendPush(
    subscription: { endpoint: string; p256dh: string; auth: string },
    payload: PushPayload
  ): Promise<PushSendResult> {
    if (!this.isConfigured) {
      return {
        success: false,
        error: 'WebPush not configured - VAPID keys missing',
      };
    }

    const webpushSubscription: webpush.PushSubscription = {
      endpoint: subscription.endpoint,
      keys: {
        p256dh: subscription.p256dh,
        auth: subscription.auth,
      },
    };

    try {
      const sentAt = new Date();
      await webpush.sendNotification(
        webpushSubscription,
        JSON.stringify(payload)
      );

      console.log(`[WebPushProvider] Push notification sent successfully`);
      return {
        success: true,
        sentAt,
      };
    } catch (error: any) {
      console.error(`[WebPushProvider] Failed to send push notification:`, error);

      // Handle expired subscription (410 Gone)
      if (error.statusCode === 410) {
        if (db) {
          await db
            .delete(pushSubscriptions)
            .where(eq(pushSubscriptions.endpoint, subscription.endpoint));
        } else {
          // Demo mode: remove from in-memory storage
          const keyToDelete = Array.from(inMemorySubscriptions.entries())
            .find(([_, sub]) => sub.endpoint === subscription.endpoint)?.[0];
          if (keyToDelete) {
            inMemorySubscriptions.delete(keyToDelete);
          }
        }
        console.log(`[WebPushProvider] Removed expired subscription`);
      }

      return {
        success: false,
        error: error.message || 'Failed to send push notification',
      };
    }
  }

  /**
   * Send push notification to all subscriptions for a user
   * Validates: Requirements 1.1 - critical alerts sent within 5 seconds
   */
  async sendToUser(userId: number, payload: PushPayload): Promise<PushSendResult[]> {
    const subscriptions = await this.getUserSubscriptions(userId);

    if (subscriptions.length === 0) {
      return [{
        success: false,
        error: `No subscriptions found for user ${userId}`,
      }];
    }

    const results = await Promise.all(
      subscriptions.map(async (sub) => {
        const result = await this.sendPush(
          {
            endpoint: sub.endpoint,
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
          payload
        );
        return {
          ...result,
          subscriptionId: sub.id,
        };
      })
    );

    return results;
  }

  /**
   * Build a push payload with required notification content
   * Validates: Requirements 1.2 - includes priority, patient name, room number, alert type
   */
  static buildAlertPayload(params: {
    priority: string;
    patientName: string;
    roomNumber: string;
    alertType: string;
    alertId: string;
    patientId: string;
    message: string;
  }): PushPayload {
    const isCritical = params.priority === 'critical';

    return {
      title: `${isCritical ? '🚨 ' : '⚠️ '}${params.alertType}: ${params.patientName}`,
      body: `Room ${params.roomNumber} - ${params.message}`,
      icon: '/icons/icon-192x192.png',
      badge: '/icons/badge-72x72.png',
      tag: params.alertId,
      data: {
        alertId: params.alertId,
        patientId: params.patientId,
        patientName: params.patientName,
        roomNumber: params.roomNumber,
        priority: params.priority,
        alertType: params.alertType,
        url: `/patient/${params.patientId}`,
      },
      actions: [
        { action: 'view', title: 'View Patient' },
        { action: 'acknowledge', title: 'Acknowledge' },
      ],
      requireInteraction: isCritical,
    };
  }
}

// Export singleton instance
export const webPushProvider = new WebPushProvider();
