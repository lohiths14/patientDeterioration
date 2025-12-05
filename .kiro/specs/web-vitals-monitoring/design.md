# Design Document: Web Vitals Performance Monitoring

## Overview

This design adds Web Vitals performance monitoring to track Core Web Vitals (LCP, FID, CLS) and additional metrics (TTFB, INP, TTI). The implementation uses the web-vitals library for metric collection, provides a reporting mechanism for analytics, includes a performance dashboard for visualization, and integrates performance budgets into the CI/CD pipeline.

## Architecture

```mermaid
graph TB
    subgraph "Client - Browser"
        A[web-vitals Library]
        B[Performance Observer]
        C[Metrics Collector]
        D[Reporter]
    end
    
    subgraph "Reporting"
        E[Analytics Endpoint]
        F[Console Logger - Dev]
        G[Beacon API]
    end
    
    subgraph "Dashboard"
        H[Performance Dashboard Page]
        I[Metrics API]
        J[Charts - Recharts]
    end
    
    subgraph "CI/CD"
        K[Lighthouse CI]
        L[Budget Validator]
        M[GitHub Actions]
    end
    
    A --> B --> C
    C --> D
    D --> E & F & G
    E --> I --> H
    H --> J
    M --> K --> L
```

## Components and Interfaces

### File Structure

```
client/src/
├── lib/
│   └── web-vitals/
│       ├── index.ts           # Main entry point
│       ├── collector.ts       # Metrics collection
│       ├── reporter.ts        # Reporting logic
│       ├── thresholds.ts      # Google thresholds
│       └── types.ts           # TypeScript types
├── pages/
│   └── performance-dashboard.tsx  # Dashboard page
├── components/
│   └── performance/
│       ├── MetricCard.tsx     # Individual metric display
│       ├── TrendChart.tsx     # Metric trends over time
│       └── PageRanking.tsx    # Page performance ranking

server/
├── routes/
│   └── performance.ts         # Performance metrics API
└── storage/
    └── performance-storage.ts # Metrics persistence

.github/
└── workflows/
    └── performance.yml        # Performance CI workflow

lighthouse/
├── lighthouserc.js           # Lighthouse CI config
└── budgets.json              # Performance budgets
```

### Web Vitals Collector Interface

```typescript
// client/src/lib/web-vitals/collector.ts
import { onLCP, onFID, onCLS, onTTFB, onINP } from 'web-vitals';

interface MetricData {
  name: 'LCP' | 'FID' | 'CLS' | 'TTFB' | 'INP';
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  delta: number;
  id: string;
  navigationType: string;
}

interface CollectorConfig {
  reportAllChanges: boolean;
  durationThreshold: number;
}

function initWebVitals(config: CollectorConfig, onMetric: (metric: MetricData) => void): void;
```

### Reporter Interface

```typescript
// client/src/lib/web-vitals/reporter.ts
interface ReportPayload {
  metrics: MetricData[];
  page: string;
  timestamp: string;
  userAgent: string;
  connectionType?: string;
  deviceMemory?: number;
}

interface ReporterConfig {
  endpoint: string;
  batchSize: number;
  flushInterval: number;
  enableConsoleLog: boolean;
}

function createReporter(config: ReporterConfig): {
  report: (metric: MetricData) => void;
  flush: () => Promise<void>;
};
```

### Thresholds Configuration

```typescript
// client/src/lib/web-vitals/thresholds.ts
interface MetricThresholds {
  good: number;
  needsImprovement: number;
}

const THRESHOLDS: Record<string, MetricThresholds> = {
  LCP: { good: 2500, needsImprovement: 4000 },      // milliseconds
  FID: { good: 100, needsImprovement: 300 },        // milliseconds
  CLS: { good: 0.1, needsImprovement: 0.25 },       // score
  TTFB: { good: 800, needsImprovement: 1800 },      // milliseconds
  INP: { good: 200, needsImprovement: 500 },        // milliseconds
};

function categorizeMetric(name: string, value: number): 'good' | 'needs-improvement' | 'poor';
```

## Data Models

### Performance Metrics Schema

```typescript
// shared/types/performance.ts
interface PerformanceMetric {
  id: string;
  page: string;
  metricName: string;
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  timestamp: Date;
  sessionId: string;
  userAgent: string;
}

interface PagePerformanceSummary {
  page: string;
  lcp: { p75: number; rating: string };
  fid: { p75: number; rating: string };
  cls: { p75: number; rating: string };
  ttfb: { p75: number; rating: string };
  inp: { p75: number; rating: string };
  overallScore: number;
  sampleCount: number;
}

interface PerformanceBudget {
  metric: string;
  budget: number;
  page?: string;  // Optional page-specific budget
}
```

### Database Schema

```sql
-- Performance metrics table
CREATE TABLE performance_metrics (
  id SERIAL PRIMARY KEY,
  page VARCHAR(255) NOT NULL,
  metric_name VARCHAR(50) NOT NULL,
  value DECIMAL(10, 4) NOT NULL,
  rating VARCHAR(20) NOT NULL,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  session_id VARCHAR(100),
  user_agent TEXT,
  connection_type VARCHAR(50),
  device_memory INTEGER
);

CREATE INDEX idx_metrics_page_timestamp ON performance_metrics(page, timestamp);
CREATE INDEX idx_metrics_name ON performance_metrics(metric_name);
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Metric categorization correctness
*For any* metric value, the categorization (good, needs-improvement, poor) SHALL match Google's published thresholds for that metric type.
**Validates: Requirements 1.4**

### Property 2: Report payload completeness
*For any* performance report sent to the analytics endpoint, it SHALL include page URL, timestamp, and metric data.
**Validates: Requirements 3.2**

### Property 3: Threshold violation flagging
*For any* metric that exceeds its configured threshold, the report SHALL include a flag indicating the violation.
**Validates: Requirements 3.4**

### Property 4: Page ranking by performance
*For any* set of pages displayed in the dashboard, they SHALL be ranked in order of their overall performance score (best to worst or configurable).
**Validates: Requirements 4.3**

### Property 5: Poor performance highlighting
*For any* page with one or more metrics rated as "poor", the dashboard SHALL visually highlight that page for attention.
**Validates: Requirements 4.4**

### Property 6: Budget violation alerting
*For any* metric that exceeds its defined performance budget, the system SHALL generate an alert or notification.
**Validates: Requirements 5.2**

## Error Handling

### Collection Errors
- Gracefully handle browsers that don't support Performance Observer
- Fall back to basic timing API when web-vitals unavailable
- Log errors without breaking application functionality

### Reporting Errors
- Queue failed reports for retry
- Use Beacon API for reliable delivery on page unload
- Implement exponential backoff for failed requests

### Dashboard Errors
- Show placeholder when no data available
- Handle missing metrics gracefully
- Display error states with retry options

## Testing Strategy

### Unit Testing
- Test metric categorization logic
- Test threshold comparison functions
- Test report payload formatting
- Test budget validation logic

### Property-Based Testing
- Generate random metric values and verify categorization
- Generate random page performance data and verify ranking
- Generate random budget configurations and verify violation detection

**Property-Based Testing Library:** fast-check

**Test Annotation Format:** Each property-based test MUST include:
```typescript
// **Feature: web-vitals-monitoring, Property {number}: {property_text}**
```

### Integration Testing
- Test web-vitals library integration
- Test reporting to mock endpoint
- Test dashboard data fetching and display

### E2E Testing
- Verify metrics are collected on page load
- Verify dashboard displays real metrics
- Verify alerts trigger on budget violations

### Performance Testing Pattern
```typescript
// Test metric categorization
describe('categorizeMetric', () => {
  // **Feature: web-vitals-monitoring, Property 1: Metric categorization correctness**
  it.prop([fc.float({ min: 0, max: 10000 })])('categorizes LCP correctly', (value) => {
    const rating = categorizeMetric('LCP', value);
    if (value <= 2500) expect(rating).toBe('good');
    else if (value <= 4000) expect(rating).toBe('needs-improvement');
    else expect(rating).toBe('poor');
  });
});
```
