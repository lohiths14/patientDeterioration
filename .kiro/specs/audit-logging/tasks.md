# Implementation Plan

- [ ] 1. Create audit database schema
  - [ ] 1.1 Create audit events table
    - Add auditEvents table to shared/schema.ts with all fields
    - Add auditArchive table for long-term storage
    - Add securityAlerts table for security events
    - _Requirements: 1.1, 2.1, 3.1, 5.1_

  - [ ] 1.2 Create database indexes
    - Add indexes for timestamp, actorId, actionType, resourceType, resourceId
    - Add composite indexes for common query patterns
    - _Requirements: 4.3_

  - [ ] 1.3 Run database migrations
    - Generate and apply Drizzle migrations
    - Verify indexes are created
    - _Requirements: 4.3_

- [ ] 2. Implement Hash Generator
  - [ ] 2.1 Create hash generator module
    - Implement `HashGenerator` class in `server/lib/hash-generator.ts`
    - Implement generateEventHash with SHA-256
    - Implement verifyChain for integrity checking
    - _Requirements: 5.1, 5.2, 5.3_

  - [ ] 2.2 Write property tests for hash chain
    - **Property 9: Hash chain integrity**
    - **Validates: Requirements 5.1, 5.2, 5.3**

- [ ] 3. Implement Audit Service
  - [ ] 3.1 Create audit service
    - Implement `AuditService` class in `server/services/audit-service.ts`
    - Implement logEvent with hash generation
    - Implement logEventAsync for non-blocking logging
    - Implement event queue for resilience
    - _Requirements: 1.1, 2.1, 3.1, 8.2, 8.3_

  - [ ] 3.2 Implement fallback logging
    - Add fallback file writer for permanent failures
    - Add administrator alerting on failures
    - _Requirements: 8.4_

  - [ ] 3.3 Write property tests for audit service
    - **Property 1: PHI access logging completeness**
    - **Property 2: Modification change tracking**
    - **Property 3: Authentication event logging completeness**
    - **Property 5: Configuration change logging completeness**
    - **Validates: Requirements 1.1, 1.2, 1.5, 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3, 3.4**

  - [ ] 3.4 Write property tests for resilience
    - **Property 15: Event queue resilience**
    - **Property 16: Fallback logging on permanent failure**
    - **Validates: Requirements 8.2, 8.3, 8.4**

- [ ] 4. Checkpoint - Ensure audit service tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 5. Implement Audit Middleware
  - [ ] 5.1 Create audit middleware
    - Implement `auditMiddleware` in `server/middleware/audit-middleware.ts`
    - Capture actor context from request
    - Implement response interception for logging
    - _Requirements: 1.1, 1.5_

  - [ ] 5.2 Integrate middleware with routes
    - Add audit middleware to patient routes
    - Add audit middleware to auth routes
    - Add audit middleware to config routes
    - _Requirements: 1.1, 2.1, 3.1_

- [ ] 6. Implement Security Analyzer
  - [ ] 6.1 Create security analyzer
    - Implement `SecurityAnalyzer` class in `server/services/security-analyzer.ts`
    - Implement excessive access detection rule
    - Implement after-hours access detection rule
    - Implement failed login pattern detection rule
    - _Requirements: 7.1, 7.2, 7.3, 2.5_

  - [ ] 6.2 Implement security alert generation
    - Create security alerts on rule matches
    - Implement notification to security personnel
    - _Requirements: 7.4, 5.4_

  - [ ] 6.3 Write property tests for security analysis
    - **Property 4: Failed login pattern detection**
    - **Property 10: Tampering detection alert**
    - **Property 13: Security pattern detection**
    - **Property 14: Security alert notification**
    - **Validates: Requirements 2.5, 5.4, 7.1, 7.2, 7.3, 7.4**

- [ ] 7. Implement Query Service
  - [ ] 7.1 Create audit query service
    - Implement `AuditQueryService` class in `server/services/audit-query-service.ts`
    - Implement search with filters (user, action, resource, date range)
    - Implement full-text search on descriptions
    - Implement pagination
    - _Requirements: 4.1, 4.2_

  - [ ] 7.2 Implement export functionality
    - Implement CSV export
    - Implement PDF export using jspdf
    - _Requirements: 4.4_

  - [ ] 7.3 Write property tests for query service
    - **Property 6: Search filter correctness**
    - **Property 7: Full-text search correctness**
    - **Property 8: Search performance constraint**
    - **Validates: Requirements 4.1, 4.2, 4.3**

- [ ] 8. Checkpoint - Ensure query service tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 9. Implement Archival System
  - [ ] 9.1 Create archival service
    - Implement archiveOldEvents method in AuditService
    - Move events older than retention period to archive
    - Log deletion actions
    - _Requirements: 6.2, 6.4_

  - [ ] 9.2 Implement archive retrieval
    - Implement getArchivedEvents method
    - Support same filters as main query
    - _Requirements: 6.3_

  - [ ] 9.3 Write property tests for archival
    - **Property 11: Archive before delete**
    - **Property 12: Archive retrieval performance**
    - **Validates: Requirements 6.2, 6.3, 6.4**

- [ ] 10. Create API Routes
  - [ ] 10.1 Create audit query routes
    - GET /api/audit/events - Search audit events
    - GET /api/audit/events/:id - Get single event
    - GET /api/audit/export - Export to CSV/PDF
    - _Requirements: 4.1, 4.4_

  - [ ] 10.2 Create integrity verification routes
    - POST /api/audit/verify - Verify log integrity
    - GET /api/audit/security-alerts - Get security alerts
    - _Requirements: 5.3_

  - [ ] 10.3 Create archive routes
    - GET /api/audit/archive - Search archived events
    - POST /api/audit/archive - Trigger archival job
    - _Requirements: 6.2, 6.3_

- [ ] 11. Checkpoint - Ensure all API tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 12. Create Frontend Components
  - [ ] 12.1 Create audit log viewer component
    - Create `client/src/components/audit-log-viewer.tsx`
    - Display audit events with filters
    - Add full-text search
    - Add export buttons
    - _Requirements: 4.1, 4.2, 4.4_

  - [ ] 12.2 Create security alerts component
    - Create `client/src/components/security-alerts.tsx`
    - Display security alerts with severity
    - Add acknowledgment functionality
    - _Requirements: 7.1, 7.4_

  - [ ] 12.3 Create integrity status component
    - Create `client/src/components/audit-integrity.tsx`
    - Display integrity verification status
    - Show last verification timestamp
    - _Requirements: 5.3_

  - [ ] 12.4 Add audit pages to settings
    - Add audit log page to admin settings
    - Add security alerts page
    - _Requirements: 4.1, 7.1_

- [ ] 13. Final Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

