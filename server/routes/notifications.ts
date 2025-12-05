import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
    subscribeToPush,
    unsubscribeFromPush,
    sendPushNotification,
    sendCriticalAlert,
    getActiveSubscriptions,
    isUserSubscribed
} from '../lib/push-notifications';

export const notificationsRouter = Router();

// Validation schema for push subscription
const subscriptionSchema = z.object({
    endpoint: z.string().url(),
    keys: z.object({
        p256dh: z.string(),
        auth: z.string()
    })
});

/**
 * Subscribe to push notifications
 * POST /api/notifications/subscribe
 */
notificationsRouter.post('/subscribe', async (req: Request, res: Response) => {
    try {
        const subscription = subscriptionSchema.parse(req.body);
        const userId = (req.user as any)?.id;

        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        subscribeToPush(userId, subscription as any);

        res.json({
            success: true,
            message: 'Successfully subscribed to push notifications'
        });
    } catch (error) {
        console.error('Push subscription error:', error);
        res.status(400).json({
            error: 'Failed to subscribe to push notifications',
            details: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});

/**
 * Unsubscribe from push notifications
 * POST /api/notifications/unsubscribe
 */
notificationsRouter.post('/unsubscribe', (req: Request, res: Response) => {
    const userId = (req.user as any)?.id;

    if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    unsubscribeFromPush(userId);

    res.json({
        success: true,
        message: 'Successfully unsubscribed from push notifications'
    });
});

/**
 * Get subscription status
 * GET /api/notifications/status
 */
notificationsRouter.get('/status', (req: Request, res: Response) => {
    const userId = (req.user as any)?.id;

    if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    res.json({
        subscribed: isUserSubscribed(userId),
        totalSubscriptions: getActiveSubscriptions()
    });
});

/**
 * Send test notification (development only)
 * POST /api/notifications/test
 */
notificationsRouter.post('/test', async (req: Request, res: Response) => {
    const userId = (req.user as any)?.id;

    if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const success = await sendPushNotification(userId, {
        title: 'Test Notification',
        body: 'This is a test push notification from Patient Deterioration Predictor',
        icon: '/icons/icon-192x192.png',
        data: { test: true }
    });

    if (success) {
        res.json({
            success: true,
            message: 'Test notification sent successfully'
        });
    } else {
        res.status(400).json({
            success: false,
            message: 'Failed to send test notification. User may not be subscribed.'
        });
    }
});

/**
 * Trigger a test critical alert
 * POST /api/notifications/test-alert
 */
notificationsRouter.post('/test-alert', async (req: Request, res: Response) => {
    const userId = (req.user as any)?.id;

    if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const success = await sendCriticalAlert(userId, {
        patientName: 'John Doe',
        patientId: 'test-patient-1',
        severity: 'critical',
        message: 'Heart rate dangerously high: 145 bpm',
        alertId: `test-alert-${Date.now()}`
    });

    if (success) {
        res.json({
            success: true,
            message: 'Test critical alert sent successfully'
        });
    } else {
        res.status(400).json({
            success: false,
            message: 'Failed to send test alert'
        });
    }
});

export default notificationsRouter;
