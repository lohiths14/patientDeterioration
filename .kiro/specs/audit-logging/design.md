# Design Document: Audit Logging System

## Overview

This design document describes the architecture and implementation of a comprehensive audit logging system for HIPAA compliance. The system captures all user actions on patient data, authentication events, and configuration changes with tamper-evident storage and long-term retention capabilities.

## Architecture

```mermaid
graph TB
    subgraph "Application Layer"
        API[Express Routes] --> AM[Audit Middleware]
        AM --> AQ[Audit Queue]
        AUTH[Auth Service] --> AM
        PS[Patient Service] --> AM
        CS[Config Service] --> AM
    end
    
    subgraph "Audit Processing"
        AQ --> AP[Audit Processor]
        AP --> HG[Hash Generator]
        HG --> AS[Audit Storage]
        AP --> SA[Security Analyzer]
        SA --> AN[Alert Notifier]
    end
    
    subgraph "Storage Layer"
        AS --> DB[(Audit Database)]
        AS --> AR[Archive Storage]
        FB[Fallback Log] --> AS
    end
    
    subgraph "Query Layer"
        QS[Query Service] --> DB
        QS --> AR
        QS --> RE[Report Exporter]
    end
    
    subgraph "Integrity"
        IV[Integrity Verifier] --> DB
        IV --> |Tampering Detected| AN
    end
```

## Components and Interfaces

### 1. Audit Event Schema (`shared/audit-schema.ts`)

```typescript
// Audit action types
export const auditActionTypes = [
  // Patient data actions
  "patient.view", "patient.create", "patient.update", "patient.delete",
  "patient.vitals.view", "patient.vitals.update", "patient.export",
  // Authentication actions
  "auth.login.success", "auth.login.failure", "auth.logout", "auth.session.expire",
  // Alert actions
  "alert.view", "alert.acknowledge", "alert.resolve",
  // Configuration actions
  "config.threshold.update", "config.escalation.update", "config.user.role.update",
  // System actions
  "system.audit.export", "system.audit.archive", "system.audit.delete"
] as const;
export type AuditActionType = typeof auditActionTypes[number];

// Resource types
export const auditResourceTypes = ["patient", "alert", "user", "config", "system"] as const;
export type AuditResourceType = typeof auditResourceTypes[number];

// Audit event table
export const auditEvents = pgTable("audit_events", {
  id: text("id").primaryKey(),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
  
  // Actor information
  actorId: integer("actor_id").references(() => users.id),
  actorUsername: text("actor_username"),
  actorRole: text("actor_role"),
  actorIpAddress: text("actor_ip_address"),
  sessionId: text("session_id"),
  
  // Action information
  actionType: text("action_type").$type<AuditActionType>().notNull(),
  actionDescription: text("action_description"),
  actionReason: text("action_reason"),
  
  // Resource information
  resourceType: text("resource_type").$type<AuditResourceType>().notNull(),
  resourceId: text("resource_id"),
  resourceName: text("resource_name"),
  
  // Change tracking
  previousValues: jsonb("previous_values"),
  newValues: jsonb("new_values"),
  
  // Metadata
  metadata: jsonb("metadata").$type<Record<string, any>>(),
  
  // Integrity
  eventHash: text("event_hash").notNull(),
  previousHash: text("previous_hash"),
  
  // Flags
  priority: text("priority").default("normal"), // normal, elevated, critical
  flaggedForReview: boolean("flagged_for_review").default(false),
});

// Audit archive table (same structure, separate storage)
export const auditArchive = pgTable("audit_archive", {
  ...auditEvents,
  archivedAt: timestamp("archived_at").notNull().defaultNow(),
});

// Security alerts table
export const securityAlerts = pgTable("security_alerts", {
  id: text("id").primaryKey(),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
  alertType: text("alert_type").notNull(),
  severity: text("severity").notNull(), // warning, critical
  description: text("description").notNull(),
  relatedEventIds: jsonb("related_event_ids").$type<string[]>(),
  acknowledged: boolean("acknowledged").default(false),
  acknowledgedBy: integer("acknowledged_by").references(() => users.id),
  acknowledgedAt: timestamp("acknowledged_at"),
});
```

### 2. Audit Service (`server/services/audit-service.ts`)

```typescript
export interface AuditEventInput {
  actorId?: number;
  actorUsername?: string;
  actorRole?: string;
  actorIpAddress?: string;
  sessionId?: string;
  actionType: AuditActionType;
  actionDescription?: string;
  actionReason?: string;
  resourceType: AuditResourceType;
  resourceId?: string;
  resourceName?: string;
  previousValues?: Record<string, any>;
  newValues?: Record<string, any>;
  metadata?: Record<string, any>;
}

export class AuditService {
  private eventQueue: AuditEventInput[] = [];
  private lastHash: string = "";
  
  constructor(
    private storage: IAuditStorage,
    private securityAnalyzer: SecurityAnalyzer,
    private hashGenerator: HashGenerator
  );
  
  async logEvent(input: AuditEventInput): Promise<string>;
  async logEventAsync(input: AuditEventInput): void; // Non-blocking
  async processQueue(): Promise<void>;
  async getEvents(filters: AuditFilters): Promise<AuditEvent[]>;
  async verifyIntegrity(startDate: Date, endDate: Date): Promise<IntegrityReport>;
  async archiveOldEvents(olderThanYears: number): Promise<number>;
}
```

### 3. Audit Middleware (`server/middleware/audit-middleware.ts`)

```typescript
export function auditMiddleware(options: AuditMiddlewareOptions) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const startTime = Date.now();
    
    // Capture request details
    const auditContext: AuditContext = {
      actorId: req.user?.id,
      actorUsername: req.user?.username,
      actorRole: req.user?.role,
      actorIpAddress: req.ip,
      sessionId: req.sessionID,
    };
    
    // Attach to request for use in route handlers
    req.auditContext = auditContext;
    
    // Capture response
    const originalSend = res.send;
    res.send = function(body) {
      // Log based on route and response
      if (options.shouldLog(req, res)) {
        auditService.logEventAsync({
          ...auditContext,
          actionType: options.getActionType(req),
          resourceType: options.getResourceType(req),
          resourceId: req.params.id,
          metadata: {
            method: req.method,
            path: req.path,
            statusCode: res.statusCode,
            responseTimeMs: Date.now() - startTime,
          }
        });
      }
      return originalSend.call(this, body);
    };
    
    next();
  };
}
```

### 4. Hash Generator (`server/lib/hash-generator.ts`)

```typescript
export class HashGenerator {
  private algorithm = 'sha256';
  
  generateEventHash(event: AuditEventInput, previousHash: string): string {
    const data = JSON.stringify({
      ...event,
      previousHash,
      timestamp: new Date().toISOString()
    });
    return crypto.createHash(this.algorithm).update(data).digest('hex');
  }
  
  verifyChain(events: AuditEvent[]): ChainVerificationResult {
    let previousHash = "";
    const invalidEvents: string[] = [];
    
    for (const event of events) {
      const expectedHash = this.generateEventHash(event, previousHash);
      if (event.eventHash !== expectedHash) {
        invalidEvents.push(event.id);
      }
      previousHash = event.eventHash;
    }
    
    return {
      valid: invalidEvents.length === 0,
      invalidEventIds: invalidEvents
    };
  }
}
```

### 5. Security Analyzer (`server/services/security-analyzer.ts`)

```typescript
export interface SecurityRule {
  name: string;
  check: (event: AuditEvent, context: AnalysisContext) => boolean;
  severity: "warning" | "critical";
  description: string;
}

export class SecurityAnalyzer {
  private rules: SecurityRule[] = [
    {
      name: "excessive_patient_access",
      check: (event, ctx) => ctx.patientAccessCount > 50,
      severity: "warning",
      description: "User accessed more than 50 patient records in 1 hour"
    },
    {
      name: "after_hours_access",
      check: (event) => {
        const hour = new Date(event.timestamp).getHours();
        return hour < 6 || hour > 22;
      },
      severity: "warning", 
      description: "Access occurred outside normal hours"
    },
    {
      name: "multiple_failed_logins",
      check: (event, ctx) => ctx.failedLoginCount > 5,
      severity: "critical",
      description: "Multiple failed login attempts detected"
    }
  ];
  
  async analyzeEvent(event: AuditEvent): Promise<SecurityAlert[]>;
  async getAnalysisContext(actorId: number): Promise<AnalysisContext>;
}
```

### 6. Query Service (`server/services/audit-query-service.ts`)

```typescript
export interface AuditFilters {
  startDate?: Date;
  endDate?: Date;
  actorId?: number;
  actionTypes?: AuditActionType[];
  resourceTypes?: AuditResourceType[];
  resourceId?: string;
  searchText?: string;
  flaggedOnly?: boolean;
  limit?: number;
  offset?: number;
}

export class AuditQueryService {
  constructor(private storage: IAuditStorage);
  
  async search(filters: AuditFilters): Promise<PaginatedResult<AuditEvent>>;
  async exportToCsv(filters: AuditFilters): Promise<Buffer>;
  async exportToPdf(filters: AuditFilters): Promise<Buffer>;
  async getStatistics(filters: AuditFilters): Promise<AuditStatistics>;
}
```

## Data Models

### Audit Event Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant M as Middleware
    participant S as Audit Service
    participant H as Hash Generator
    participant A as Security Analyzer
    participant D as Database
    
    C->>M: HTTP Request
    M->>M: Capture context
    M->>C: Response
    M->>S: logEventAsync()
    S->>S: Add to queue
    S->>S: Process queue
    S->>H: Generate hash
    H-->>S: Event hash
    S->>D: Store event
    S->>A: Analyze event
    A-->>S: Security alerts
    S->>D: Store alerts
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: PHI access logging completeness
*For any* patient data access (view, modify, export), the audit event SHALL contain actor ID, patient ID, timestamp, action type, IP address, and session ID.
**Validates: Requirements 1.1, 1.5**

### Property 2: Modification change tracking
*For any* patient data modification, the audit event SHALL contain both previousValues and newValues with the changed fields.
**Validates: Requirements 1.2**

### Property 3: Authentication event logging completeness
*For any* authentication event (login success, login failure, logout, session expiry), the audit event SHALL contain the appropriate fields including user ID, timestamp, IP address, and event-specific details.
**Validates: Requirements 2.1, 2.2, 2.3, 2.4**

### Property 4: Failed login pattern detection
*For any* sequence of more than 5 failed login attempts from the same IP or username within 1 hour, the system SHALL generate a security alert.
**Validates: Requirements 2.5**

### Property 5: Configuration change logging completeness
*For any* configuration change (thresholds, escalation rules, user roles), the audit event SHALL contain actor ID, old values, new values, timestamp, and a non-empty reason.
**Validates: Requirements 3.1, 3.2, 3.3, 3.4**

### Property 6: Search filter correctness
*For any* audit log search with filters, the returned events SHALL only include events matching all specified filter criteria (user ID, action type, resource type, date range).
**Validates: Requirements 4.1**

### Property 7: Full-text search correctness
*For any* audit log search with text query, the returned events SHALL contain the search term in the action description or related fields.
**Validates: Requirements 4.2**

### Property 8: Search performance constraint
*For any* typical audit log search (up to 1000 results), the response time SHALL be less than 500 milliseconds.
**Validates: Requirements 4.3**

### Property 9: Hash chain integrity
*For any* sequence of audit events, each event's previousHash SHALL equal the eventHash of the immediately preceding event, and any modification to an event SHALL cause integrity verification to fail.
**Validates: Requirements 5.1, 5.2, 5.3**

### Property 10: Tampering detection alert
*For any* detected hash chain integrity violation, the system SHALL generate a critical security alert.
**Validates: Requirements 5.4**

### Property 11: Archive before delete
*For any* audit log deletion, the logs SHALL be archived to long-term storage before deletion, and a deletion audit event SHALL be created.
**Validates: Requirements 6.2, 6.4**

### Property 12: Archive retrieval performance
*For any* archived audit log retrieval request, the response time SHALL be less than 30 seconds.
**Validates: Requirements 6.3**

### Property 13: Security pattern detection
*For any* access pattern matching security rules (excessive access, after-hours access), the system SHALL flag the activity and generate appropriate alerts.
**Validates: Requirements 7.1, 7.2, 7.3**

### Property 14: Security alert notification
*For any* generated security alert, notifications SHALL be sent to designated security personnel.
**Validates: Requirements 7.4**

### Property 15: Event queue resilience
*For any* audit event when the primary storage is unavailable, the event SHALL be queued and processed later with the original timestamp preserved.
**Validates: Requirements 8.2, 8.3**

### Property 16: Fallback logging on permanent failure
*For any* permanent audit logging failure, the system SHALL alert administrators and write to a fallback location.
**Validates: Requirements 8.4**

## Error Handling

### Audit Service Errors

| Error Type | Action | Recovery |
|------------|--------|----------|
| Database unavailable | Queue event | Process when available |
| Queue full | Write to fallback | Alert admin |
| Hash generation failure | Log error, skip hash | Alert admin |
| Invalid event data | Reject with error | Return validation errors |

### Fallback Strategy

```typescript
// server/services/audit-service.ts
async logEvent(input: AuditEventInput): Promise<string> {
  try {
    return await this.storage.store(input);
  } catch (error) {
    // Queue for later processing
    this.eventQueue.push({ ...input, originalTimestamp: new Date() });
    
    if (this.eventQueue.length > MAX_QUEUE_SIZE) {
      // Write to fallback file
      await this.writeFallbackLog(this.eventQueue);
      await this.alertAdministrators("Audit queue overflow");
      this.eventQueue = [];
    }
    
    throw error;
  }
}
```

## Testing Strategy

### Property-Based Testing Library
- **TypeScript**: `fast-check` library

### Unit Tests

1. **Audit Service**
   - Test event creation with all field types
   - Test queue processing
   - Test hash generation

2. **Hash Generator**
   - Test hash consistency
   - Test chain verification
   - Test tampering detection

3. **Security Analyzer**
   - Test each security rule
   - Test pattern detection
   - Test alert generation

4. **Query Service**
   - Test filter combinations
   - Test full-text search
   - Test export formats

### Property-Based Tests

1. **Property 1 (PHI logging)**: Generate random patient access events, verify all required fields
2. **Property 6 (Filter correctness)**: Generate random filters and events, verify filtering
3. **Property 9 (Hash chain)**: Generate event sequences, verify chain integrity
4. **Property 13 (Security detection)**: Generate access patterns, verify detection

### Integration Tests

1. **End-to-end audit flow**: User action → middleware → audit log → verification
2. **Integrity verification**: Create events → modify one → verify detection
3. **Queue resilience**: Disable storage → log events → restore → verify processing

