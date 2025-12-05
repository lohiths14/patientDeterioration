# Design Document: Advanced Alert System

## Overview

This design document describes the architecture and implementation of an advanced alert system with multi-level escalation, acknowledgment workflows, and analytics. The system extends the existing alert infrastructure to provide comprehensive clinical alert management with configurable escalation chains, multi-channel notifications, and detailed analytics for quality improvement.

## Architecture

```mermaid
graph TB
    subgraph "Alert Generation"
        VS[Vital Signs Update] --> AE[Alert Engine]
        ML[ML Predictions] --> AE
        AE --> AQ[Alert Queue]
    end
    
    subgraph "Alert Processing"
        AQ --> ES[Escalation Service]
        ES --> NS[Notification Service]
        NS --> |In-App| WS[WebSocket]
        NS --> |Email| EM[Email Provider]
        NS --> |SMS| SM[SMS Provider]
    end
    
    subgraph "Alert Management"
        API[Alert API] --> AS[Alert Service]
        AS --> DB[(Alert Database)]
        AS --> ES
        AS --> AN[Analytics Service]
    end
    
    subgraph "Configuration"
        CFG[Config API] --> CS[Config Service]
        CS --> DB
    end
    
    subgraph "Frontend"
        AP[Alert Panel] --> API
        AH[Alert History] --> API
        AD[Analytics Dashboard] --> API
        ST[Settings] --> CFG
    end
```

## Components and Interfaces

### 1. Enhanced Alert Schema (`shared/schema.ts`)

```typescript
// Extended alert status
export const alertStatuses = ["active", "acknowledged", "resolved", "escalated", "archived"] as const;
export type AlertStatus = typeof alertStatuses[number];

// Alert priority levels
export const alertPriorities = ["low", "medium", "high", "critical"] as const;
export type AlertPriority = typeof alertPriorities[number];

// Action categories for acknowledgment
export const actionCategories = ["monitoring", "intervention", "escalated", "false_alarm"] as const;
export type ActionCategory = typeof actionCategories[number];

// Outcome categories for resolution
export const outcomeCategories = ["stabilized", "transferred", "intervention_successful", "false_positive"] as const;
export type OutcomeCategory = typeof outcomeCategories[number];

// Enhanced Alert Table
export const alerts = pgTable("alerts", {
  id: text("id").primaryKey(),
  patientId: text("patient_id").notNull().references(() => patients.id),
  patientName: text("patient_name").notNull(),
  roomNumber: text("room_number").notNull(),
  ward: text("ward").notNull(),
  type: text("type").notNull(),
  message: text("message").notNull(),
  priority: text("priority").$type<AlertPriority>().notNull(),
  triggeredVitals: jsonb("triggered_vitals").$type<string[]>().notNull(),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
  status: text("status").$type<AlertStatus>().notNull().default("active"),
  
  // Escalation tracking
  escalationLevel: integer("escalation_level").notNull().default(0),
  escalatedAt: timestamp("escalated_at"),
  escalationChainId: text("escalation_chain_id"),
  
  // Acknowledgment details
  acknowledgedBy: integer("acknowledged_by").references(() => users.id),
  acknowledgedAt: timestamp("acknowledged_at"),
  acknowledgmentNotes: text("acknowledgment_notes"),
  actionCategory: text("action_category").$type<ActionCategory>(),
  
  // Resolution details
  resolvedBy: integer("resolved_by").references(() => users.id),
  resolvedAt: timestamp("resolved_at"),
  resolutionNotes: text("resolution_notes"),
  outcomeCategory: text("outcome_category").$type<OutcomeCategory>(),
  responseTimeMs: integer("response_time_ms"),
});

// Escalation Chain Configuration
export const escalationChains = pgTable("escalation_chains", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  ward: text("ward"),
  priority: text("priority").$type<AlertPriority>(),
  levels: jsonb("levels").$type<EscalationLevel[]>().notNull(),
  isDefault: boolean("is_default").default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export interface EscalationLevel {
  level: number;
  roles: string[];
  timeoutMinutes: number;
  notificationChannels: NotificationChannel[];
}

export type NotificationChannel = "in_app" | "email" | "sms";

// Alert Thresholds Configuration
export const alertThresholds = pgTable("alert_thresholds", {
  id: text("id").primaryKey(),
  ward: text("ward"),
  patientCategory: text("patient_category"),
  vitalSign: text("vital_sign").notNull(),
  minValue: doublePrecision("min_value"),
  maxValue: doublePrecision("max_value"),
  priority: text("priority").$type<AlertPriority>().notNull(),
  isActive: boolean("is_active").default(true),
});

// Alert Archive Table
export const alertArchive = pgTable("alert_archive", {
  // Same structure as alerts table
  ...alerts,
  archivedAt: timestamp("archived_at").notNull().defaultNow(),
});
```

### 2. Alert Service (`server/services/alert-service.ts`)

```typescript
export interface CreateAlertInput {
  patientId: string;
  type: string;
  message: string;
  priority: AlertPriority;
  triggeredVitals: string[];
}

export interface AcknowledgeAlertInput {
  alertId: string;
  userId: number;
  actionCategory: ActionCategory;
  notes?: string;
}

export interface ResolveAlertInput {
  alertId: string;
  userId: number;
  outcomeCategory: OutcomeCategory;
  notes?: string;
}

export class AlertService {
  constructor(
    private storage: IStorage,
    private escalationService: EscalationService,
    private notificationService: NotificationService
  );
  
  async createAlert(input: CreateAlertInput): Promise<Alert>;
  async acknowledgeAlert(input: AcknowledgeAlertInput): Promise<Alert>;
  async resolveAlert(input: ResolveAlertInput): Promise<Alert>;
  async getAlertById(id: string): Promise<Alert | undefined>;
  async getActiveAlerts(filters?: AlertFilters): Promise<Alert[]>;
  async getPatientAlertHistory(patientId: string, filters?: AlertFilters): Promise<Alert[]>;
  async archiveOldAlerts(olderThanDays: number): Promise<number>;
}
```

### 3. Escalation Service (`server/services/escalation-service.ts`)

```typescript
export class EscalationService {
  private escalationTimers: Map<string, NodeJS.Timeout> = new Map();
  
  constructor(
    private storage: IStorage,
    private notificationService: NotificationService
  );
  
  async startEscalationTimer(alert: Alert): Promise<void>;
  async stopEscalationTimer(alertId: string): Promise<void>;
  async escalateAlert(alertId: string): Promise<Alert>;
  async getEscalationChain(ward: string, priority: AlertPriority): Promise<EscalationChain>;
  
  private async scheduleNextEscalation(alert: Alert, chain: EscalationChain): Promise<void>;
  private async notifyEscalationLevel(alert: Alert, level: EscalationLevel): Promise<void>;
}
```

### 4. Notification Service (`server/services/notification-service.ts`)

```typescript
export interface NotificationPayload {
  alertId: string;
  type: "new_alert" | "escalation" | "acknowledgment" | "resolution";
  priority: AlertPriority;
  message: string;
  patientName: string;
  roomNumber: string;
}

export class NotificationService {
  constructor(
    private emailProvider: EmailProvider,
    private smsProvider: SMSProvider,
    private webSocketService: WebSocketService
  );
  
  async sendNotification(
    userId: number,
    payload: NotificationPayload,
    channels: NotificationChannel[]
  ): Promise<NotificationResult>;
  
  async sendToRole(
    role: string,
    ward: string,
    payload: NotificationPayload,
    channels: NotificationChannel[]
  ): Promise<NotificationResult[]>;
  
  async broadcastAlert(alert: Alert): Promise<void>;
}
```

### 5. Analytics Service (`server/services/analytics-service.ts`)

```typescript
export interface AlertAnalytics {
  period: { start: Date; end: Date };
  totalAlerts: number;
  byPriority: Record<AlertPriority, number>;
  byStatus: Record<AlertStatus, number>;
  avgAcknowledgmentTimeMs: Record<AlertPriority, number>;
  avgResolutionTimeMs: Record<string, number>; // by alert type
  escalationRate: number;
  falsePositiveRate: Record<string, number>; // by alert type
}

export interface AnalyticsFilters {
  startDate?: Date;
  endDate?: Date;
  ward?: string;
  alertType?: string;
  priority?: AlertPriority;
}

export class AnalyticsService {
  constructor(private storage: IStorage);
  
  async getAlertAnalytics(filters: AnalyticsFilters): Promise<AlertAnalytics>;
  async getAcknowledgmentTrends(filters: AnalyticsFilters): Promise<TrendData[]>;
  async getEscalationTrends(filters: AnalyticsFilters): Promise<TrendData[]>;
  async getTopAlertTypes(filters: AnalyticsFilters, limit: number): Promise<AlertTypeStats[]>;
}
```

## Data Models

### Alert State Machine

```mermaid
stateDiagram-v2
    [*] --> Active: Alert Created
    Active --> Acknowledged: Staff Acknowledges
    Active --> Escalated: Timeout Reached
    Escalated --> Acknowledged: Staff Acknowledges
    Escalated --> Escalated: Next Level Timeout
    Acknowledged --> Resolved: Staff Resolves
    Resolved --> Archived: Archive Job
    Archived --> [*]
```

### Database Indexes

```sql
-- Performance indexes for alert queries
CREATE INDEX idx_alerts_patient_id ON alerts(patient_id);
CREATE INDEX idx_alerts_timestamp ON alerts(timestamp DESC);
CREATE INDEX idx_alerts_status ON alerts(status);
CREATE INDEX idx_alerts_priority ON alerts(priority);
CREATE INDEX idx_alerts_ward ON alerts(ward);
CREATE INDEX idx_alerts_status_priority ON alerts(status, priority);
CREATE INDEX idx_alerts_patient_timestamp ON alerts(patient_id, timestamp DESC);
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Escalation triggers on timeout
*For any* active alert with a configured escalation chain, if the alert remains unacknowledged for the configured timeout period, the alert SHALL be escalated to the next level and notifications SHALL be sent to all staff at that level.
**Validates: Requirements 1.1, 1.2, 1.3**

### Property 2: Acknowledgment stops escalation
*For any* alert that is acknowledged, no further escalation timers SHALL fire and the escalation process SHALL stop.
**Validates: Requirements 1.5**

### Property 3: Acknowledgment data completeness
*For any* acknowledged alert, the alert record SHALL contain the acknowledging user ID, acknowledgment timestamp, and a valid action category from the defined set.
**Validates: Requirements 2.1, 2.2, 2.3**

### Property 4: Resolution data completeness
*For any* resolved alert, the alert record SHALL contain the resolving user ID, resolution timestamp, a valid outcome category, and the calculated response time in milliseconds.
**Validates: Requirements 3.1, 3.2, 3.3, 3.4**

### Property 5: Response time calculation accuracy
*For any* resolved alert, the response time SHALL equal the difference between the resolution timestamp and the creation timestamp in milliseconds.
**Validates: Requirements 3.3**

### Property 6: Analytics metrics completeness
*For any* analytics request, the response SHALL include average acknowledgment time by priority, average resolution time by type, escalation rate, and false positive rate.
**Validates: Requirements 4.1, 4.2, 4.3, 4.4**

### Property 7: Analytics filtering correctness
*For any* analytics request with filters, the returned metrics SHALL only include data from alerts matching the specified date range, ward, and alert type filters.
**Validates: Requirements 4.5**

### Property 8: Patient alert history ordering
*For any* patient alert history request, the returned alerts SHALL be ordered by timestamp in descending order (most recent first).
**Validates: Requirements 5.1**

### Property 9: Alert history completeness
*For any* alert in the history response, the record SHALL include alert type, priority, creation timestamp, status, and if applicable, acknowledgment and resolution details.
**Validates: Requirements 5.2, 5.3**

### Property 10: Alert history filtering correctness
*For any* alert history request with filters, the returned alerts SHALL only include alerts matching the specified date range, alert type, and status filters.
**Validates: Requirements 5.4**

### Property 11: Configuration change application
*For any* new alert created after a configuration change, the alert SHALL use the updated threshold and escalation configuration.
**Validates: Requirements 6.4**

### Property 12: Configuration audit logging
*For any* configuration change, an audit log entry SHALL be created containing the administrator user ID, timestamp, and the changed values.
**Validates: Requirements 6.5**

### Property 13: Multi-channel notification delivery
*For any* new alert, notifications SHALL be sent via all channels configured for the alert's priority level and the recipients' preferences.
**Validates: Requirements 7.1, 7.2**

### Property 14: Escalation notification targeting
*For any* escalated alert, notifications SHALL be sent to all staff members at the escalation level via their configured channels.
**Validates: Requirements 7.3**

### Property 15: Notification retry on failure
*For any* failed notification delivery, the system SHALL retry with exponential backoff and log the failure.
**Validates: Requirements 7.4**

### Property 16: Query performance constraint
*For any* typical alert history query (up to 1000 results), the response time SHALL be less than 200 milliseconds.
**Validates: Requirements 8.2**

### Property 17: Alert archival correctness
*For any* resolved alert older than 90 days, the archival job SHALL move it to archive storage.
**Validates: Requirements 8.3**

### Property 18: Archive retrieval performance
*For any* archived alert retrieval request, the response time SHALL be less than 2 seconds.
**Validates: Requirements 8.4**

## Error Handling

### Alert Service Errors

| Error Type | HTTP Status | Response | Recovery Action |
|------------|-------------|----------|-----------------|
| Alert not found | 404 | `{"error": "Alert not found"}` | Client handles |
| Invalid action category | 400 | `{"error": "Invalid action category"}` | Client fixes input |
| Invalid outcome category | 400 | `{"error": "Invalid outcome category"}` | Client fixes input |
| Alert already resolved | 409 | `{"error": "Alert already resolved"}` | Client refreshes |
| Unauthorized | 403 | `{"error": "Insufficient permissions"}` | Client redirects |

### Notification Service Errors

| Error Type | Action | Retry Strategy |
|------------|--------|----------------|
| Email delivery failed | Log, retry | Exponential backoff (1s, 2s, 4s, 8s, 16s) |
| SMS delivery failed | Log, retry | Exponential backoff (1s, 2s, 4s, 8s, 16s) |
| WebSocket disconnected | Skip | No retry (client reconnects) |
| All retries exhausted | Log critical | Alert supervisor |

## Testing Strategy

### Property-Based Testing Library
- **TypeScript**: `fast-check` library (already in project)

### Unit Tests

1. **Alert Service**
   - Test alert creation with various priorities
   - Test acknowledgment flow
   - Test resolution flow
   - Test status transitions

2. **Escalation Service**
   - Test timer scheduling
   - Test escalation level progression
   - Test timer cancellation on acknowledgment

3. **Notification Service**
   - Test multi-channel delivery
   - Test preference filtering
   - Test retry logic

4. **Analytics Service**
   - Test metric calculations
   - Test filter application
   - Test date range handling

### Property-Based Tests

1. **Property 3 (Acknowledgment completeness)**: Generate random acknowledgments, verify all required fields
2. **Property 4 (Resolution completeness)**: Generate random resolutions, verify all required fields
3. **Property 5 (Response time calculation)**: Generate random timestamps, verify calculation
4. **Property 6 (Analytics completeness)**: Generate random alert sets, verify all metrics present
5. **Property 8 (History ordering)**: Generate random alerts, verify chronological order
6. **Property 10 (History filtering)**: Generate random filters, verify correct filtering

### Integration Tests

1. **End-to-end escalation flow**: Create alert → timeout → escalate → acknowledge
2. **Multi-channel notification**: Create alert → verify all channels notified
3. **Analytics accuracy**: Create known alert set → verify calculated metrics

