import webpush from 'web-push';

// Configure VAPID details
const vapidPublicKey = process.env.VITE_VAPID_PUBLIC_KEY;
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
const vapidSubject = process.env.VAPID_SUBJECT || 'mailto:lohiths7788@gmail.com';

if (vapidPublicKey && vapidPrivateKey) {
    webpush.setVapidDetails(
        vapidSubject,
        vapidPublicKey,
        vapidPrivateKey
    );
    console.log('[Push] VAPID configured successfully');
} else {
    console.warn('[Push] VAPID keys not configured - push notifications disabled');
}

// Store for push subscriptions (in production, use database)
const subscriptions = new Map<number, webpush.PushSubscription>();

/**
 * Subscribe a user to push notifications
 */
export function subscribeToPush(userId: number, subscription: webpush.PushSubscription): void {
    subscriptions.set(userId, subscription);
    console.log(`[Push] User ${userId} subscribed to push notifications`);
}

/**
 * Unsubscribe a user from push notifications
 */
export function unsubscribeFromPush(userId: number): void {
    subscriptions.delete(userId);
    console.log(`[Push] User ${userId} unsubscribed from push notifications`);
}

/**
 * Send push notification to a specific user
 */
export async function sendPushNotification(
    userId: number,
    payload: {
        title: string;
        body: string;
        icon?: string;
        badge?: string;
        data?: any;
        actions?: Array<{ action: string; title: string }>;
        tag?: string;
        requireInteraction?: boolean;
    }
): Promise<boolean> {
    const subscription = subscriptions.get(userId);

    if (!subscription) {
        console.warn(`[Push] No subscription found for user ${userId}`);
        return false;
    }

    try {
        await webpush.sendNotification(
            subscription,
            JSON.stringify(payload)
        );
        console.log(`[Push] Notification sent to user ${userId}`);
        return true;
    } catch (error) {
        console.error(`[Push] Failed to send notification to user ${userId}:`, error);

        // If subscription is invalid, remove it
        if ((error as any).statusCode === 410) {
            subscriptions.delete(userId);
        }

        return false;
    }
}

/**
 * Send push notification to multiple users
 */
export async function sendPushToMultipleUsers(
    userIds: number[],
    payload: {
        title: string;
        body: string;
        icon?: string;
        data?: any;
    }
): Promise<{ success: number; failed: number }> {
    let success = 0;
    let failed = 0;

    await Promise.all(
        userIds.map(async (userId) => {
            const sent = await sendPushNotification(userId, payload);
            if (sent) {
                success++;
            } else {
                failed++;
            }
        })
    );

    return { success, failed };
}

/**
 * Send critical alert notification
 */
export async function sendCriticalAlert(
    userId: number,
    alert: {
        patientName: string;
        patientId: string;
        severity: string;
        message: string;
        alertId: string;
    }
): Promise<boolean> {
    return sendPushNotification(userId, {
        title: `🚨 Critical Alert: ${alert.patientName}`,
        body: alert.message,
        icon: '/icons/icon-192x192.png',
        badge: '/icons/badge-72x72.png',
        data: {
            alertId: alert.alertId,
            patientId: alert.patientId,
            severity: alert.severity,
            url: `/patient/${alert.patientId}`
        },
        actions: [
            {
                action: 'view',
                title: 'View Patient'
            },
            {
                action: 'acknowledge',
                title: 'Acknowledge'
            }
        ],
        tag: alert.alertId,
        requireInteraction: true
    });
}

/**
 * Get all active subscriptions
 */
export function getActiveSubscriptions(): number {
    return subscriptions.size;
}

/**
 * Check if user is subscribed
 */
export function isUserSubscribed(userId: number): boolean {
    return subscriptions.has(userId);
}
