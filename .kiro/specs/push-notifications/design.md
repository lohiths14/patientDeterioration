# Design Document: Push Notifications System

## Overview

This design document describes the architecture for a multi-channel notification system supporting web push, email, and SMS delivery. The system integrates with the existing alert infrastructure to ensure timely delivery of critical patient alerts to clinical staff.

## Architecture

```mermaid
graph TB
    subgraph "Notification Triggers"
        AS[Alert Service] --> NQ[Notification Queue]
        ES[Escalation Service] --> NQ
    end
    
    subgraph "Notification Processing"
        NQ --> NP[Notification Processor]
        NP --> PR[Preference Resolver]
        PR --> RO[Channel Router]
    end
    
    subgraph "Delivery Channels"
        RO --> WP[Web Push Provider]
        RO --> EP[Email Provider]
        RO --> SP[SMS Provider]
        RO --> IA[In-App WebSocket]
    end
    
    subgraph "Monitoring"
        WP --> DL[Delivery Logger]
        EP --> DL
        SP --> DL
        DL --> DB[(Notification Logs)]
    end
```

## Components and Interfaces

### 1. Notification Schema (`shared/notification-schema.ts`)

```typescript
export const notificationChannels = ["web_push", "email", "sms", "in_app"] as const;
export type NotificationChannel = typeof notificationChannels[number];

export const notificationStatuses = ["pending", "sent", "delivered", "failed", "queued"] as const;
export type NotificationStatus = typeof notificationStatuses[number];

// User notification preferences
export const notificationPreferences = pgTable("notification_preferences", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  lowPriorityChannels: jsonb("low_priority_channels").$type<NotificationChannel[]>().default(["in_app"]),
  mediumPriorityChannels: jsonb("medium_priority_channels").$type<NotificationChannel[]>().default(["in_app"]),
  highPriorityChannels: jsonb("high_priority_channels").$type<NotificationChannel[]>().default(["in_app", "email"]),
  criticalPriorityChannels: jsonb("critical_priority_channels").$type<NotificationChannel[]>().default(["in_app", "email", "web_push"]),
  quietHoursStart: text("quiet_hours_start"), // HH:MM format
  quietHoursEnd: text("quiet_hours_end"),
  email: text("email"),
  phoneNumber: text("phone_number"),
});

// Push subscriptions
export const pushSubscriptions = pgTable("push_subscriptions", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  endpoint: text("endpoint").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Notification logs
export const notificationLogs = pgTable("notification_logs", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  channel: text("channel").$type<NotificationChannel>().notNull(),
  priority: text("priority").notNull(),
  status: text("status").$type<NotificationStatus>().notNull(),
  alertId: text("alert_id"),
  message: text("message").notNull(),
  sentAt: timestamp("sent_at"),
  deliveredAt: timestamp("delivered_at"),
  failureReason: text("failure_reason"),
  retryCount: integer("retry_count").default(0),
});
```

### 2. Notification Service (`server/services/notification-service.ts`)

```typescript
export interface NotificationPayload {
  recipientId: number;
  priority: AlertPriority;
  title: string;
  message: string;
  alertId?: string;
  patientId?: string;
  patientName?: string;
  roomNumber?: string;
  actionUrl?: string;
  channelOverride?: NotificationChannel[];
}

export class NotificationService {
  constructor(
    private webPushProvider: WebPushProvider,
    private emailProvider: EmailProvider,
    private smsProvider: SMSProvider,
    private webSocketService: WebSocketService,
    private preferenceService: PreferenceService
  );
  
  async send(payload: NotificationPayload): Promise<string>; // Returns tracking ID
  async sendToRole(role: string, ward: string, payload: Omit<NotificationPayload, 'recipientId'>): Promise<string[]>;
  async getDeliveryStatus(trackingId: string): Promise<NotificationLog>;
  async retryFailed(trackingId: string): Promise<void>;
}
```

### 3. Web Push Provider (`server/providers/web-push-provider.ts`)

```typescript
export class WebPushProvider {
  private vapidKeys: { publicKey: string; privateKey: string };
  
  async sendPush(subscription: PushSubscription, payload: PushPayload): Promise<boolean>;
  async subscribe(userId: number, subscription: PushSubscriptionJSON): Promise<void>;
  async unsubscribe(userId: number, endpoint: string): Promise<void>;
  getVapidPublicKey(): string;
}
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Web push delivery timing
*For any* critical alert with subscribed users, web push notifications SHALL be sent within 5 seconds of alert generation.
**Validates: Requirements 1.1**

### Property 2: Email delivery timing
*For any* high or critical alert with email-subscribed users, email notifications SHALL be sent within 30 seconds of alert generation.
**Validates: Requirements 2.1**

### Property 3: SMS delivery timing
*For any* critical alert with SMS-subscribed users, SMS notifications SHALL be sent within 10 seconds of alert generation.
**Validates: Requirements 3.1**

### Property 4: Notification content completeness
*For any* notification (push, email, SMS), the message SHALL include alert priority, patient identifier, and alert type.
**Validates: Requirements 1.2, 2.2, 3.2**

### Property 5: Retry on delivery failure
*For any* failed notification delivery (email or SMS), the system SHALL retry up to 3 times with exponential backoff and log each failure.
**Validates: Requirements 2.4, 3.3**

### Property 6: Quiet hours suppression
*For any* non-critical notification during a user's configured quiet hours, the notification SHALL be suppressed or delayed until quiet hours end.
**Validates: Requirements 4.2**

### Property 7: Preference application immediacy
*For any* notification sent after a preference change, the new preferences SHALL be applied.
**Validates: Requirements 4.3**

### Property 8: Default preference fallback
*For any* user without configured preferences, the system SHALL apply default settings (in-app for all, email for high/critical).
**Validates: Requirements 4.4**

### Property 9: Delivery logging completeness
*For any* sent notification, a log entry SHALL be created with delivery status, timestamp, channel, and recipient.
**Validates: Requirements 5.1**

### Property 10: Log filtering correctness
*For any* notification log query with filters, the returned logs SHALL only include entries matching the specified user, channel, and date range.
**Validates: Requirements 5.4**

### Property 11: Failure threshold alerting
*For any* channel where delivery failures exceed the configured threshold, an operational alert SHALL be generated.
**Validates: Requirements 5.3**

### Property 12: Queue resilience
*For any* notification when the delivery service is unavailable, the notification SHALL be queued and processed later with original priority and timestamp preserved.
**Validates: Requirements 6.2, 6.3**

### Property 13: Tracking ID generation
*For any* sent notification, the API SHALL return a unique tracking ID that can be used to query delivery status.
**Validates: Requirements 6.4**

## Error Handling

| Error Type | Action | Recovery |
|------------|--------|----------|
| Push subscription expired | Remove subscription | Prompt user to re-subscribe |
| Email delivery failed | Retry 3x | Log failure, alert if threshold exceeded |
| SMS delivery failed | Retry 3x | Log failure, alert if threshold exceeded |
| Service unavailable | Queue notification | Process when available |

## Testing Strategy

### Property-Based Tests
1. **Property 4 (Content completeness)**: Generate random notifications, verify required fields
2. **Property 5 (Retry behavior)**: Simulate failures, verify retry count and backoff
3. **Property 6 (Quiet hours)**: Generate notifications at various times, verify suppression
4. **Property 8 (Default preferences)**: Generate users without preferences, verify defaults applied
5. **Property 10 (Log filtering)**: Generate random filters, verify correct filtering

