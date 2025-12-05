# Design Document: E2E Test Coverage Expansion

## Overview

This design expands the existing Playwright E2E test suite from 3 spec files to comprehensive coverage across all application features. The expansion adds test files for authentication, clinical data management, command center, settings, error handling, and WebSocket real-time updates. Tests follow the existing patterns established in the codebase and leverage Playwright's built-in assertions and retry mechanisms.

## Architecture

```mermaid
graph TB
    subgraph "E2E Test Suite"
        A[Test Runner - Playwright]
        B[auth.spec.ts]
        C[clinical-data.spec.ts]
        D[command-center.spec.ts]
        E[settings.spec.ts]
        F[error-handling.spec.ts]
        G[websocket.spec.ts]
        H[Existing Tests]
    end
    
    subgraph "Test Utilities"
        I[Test Fixtures]
        J[Page Objects]
        K[Helper Functions]
    end
    
    subgraph "Application"
        L[Frontend - React]
        M[Backend - Express]
        N[WebSocket Server]
    end
    
    A --> B & C & D & E & F & G & H
    B & C & D & E & F & G --> I & J & K
    I & J & K --> L & M & N
```

## Components and Interfaces

### Test File Structure

```
e2e/
├── auth.spec.ts              # Authentication flow tests
├── clinical-data.spec.ts     # Medications, prescriptions, reports
├── command-center.spec.ts    # Command center functionality
├── settings.spec.ts          # User preferences and settings
├── error-handling.spec.ts    # Error states and edge cases
├── websocket.spec.ts         # Real-time update tests
├── accessibility.spec.ts     # (existing)
├── patient-monitoring.spec.ts # (existing)
├── user-workflows.spec.ts    # (existing)
└── utils/
    ├── fixtures.ts           # Test data and setup
    ├── helpers.ts            # Common test utilities
    └── page-objects.ts       # Page object models
```

### Test Utilities Interface

```typescript
// e2e/utils/fixtures.ts
interface TestUser {
  username: string;
  password: string;
  role: 'doctor' | 'nurse' | 'admin';
}

interface TestPatient {
  id: string;
  name: string;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
}

// e2e/utils/helpers.ts
async function loginAsUser(page: Page, user: TestUser): Promise<void>;
async function waitForWebSocketConnection(page: Page): Promise<void>;
async function mockApiError(page: Page, endpoint: string, statusCode: number): Promise<void>;
async function triggerVitalsUpdate(page: Page, patientId: string): Promise<void>;
```

## Data Models

### Test Configuration

```typescript
interface E2ETestConfig {
  baseURL: string;
  testUsers: {
    doctor: TestUser;
    nurse: TestUser;
    admin: TestUser;
  };
  timeouts: {
    navigation: number;
    api: number;
    websocket: number;
  };
}
```

### Test Result Tracking

```typescript
interface TestCoverage {
  specFile: string;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
  requirements: string[];
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Based on the prework analysis, the following properties can be verified through property-based testing:

### Property 1: Invalid credentials rejection
*For any* invalid credential combination (wrong password, non-existent user, empty fields), the login form SHALL display an error message and NOT navigate to the dashboard.
**Validates: Requirements 1.2**

### Property 2: Protected route redirection
*For any* protected route in the application, an unauthenticated request SHALL result in redirection to the login page.
**Validates: Requirements 1.4**

### Property 3: Medication addition persistence
*For any* valid medication data added to a patient, the medication SHALL appear in the patient's medication list after submission.
**Validates: Requirements 2.2**

### Property 4: Risk level filter accuracy
*For any* risk level filter selection, all displayed patient cards SHALL have a risk level matching the selected filter.
**Validates: Requirements 3.2**

### Property 5: Sort order correctness
*For any* sort option applied to the patient list, the resulting order SHALL match the expected sort criteria (alphabetical, risk level, admission date).
**Validates: Requirements 3.4**

### Property 6: Form validation error display
*For any* form submission with invalid data, the form SHALL display appropriate validation error messages without submitting.
**Validates: Requirements 5.3**

## Error Handling

### Test Failure Handling
- Tests use Playwright's built-in retry mechanism for flaky tests
- Screenshots captured on failure for debugging
- Video recording enabled for CI runs
- Detailed error messages with element selectors

### Network Error Simulation
- Use Playwright's route interception to mock API failures
- Test offline scenarios by blocking network requests
- Verify graceful degradation and error messages

## Testing Strategy

### Unit Testing
- Not applicable for E2E tests (E2E tests ARE the tests)

### Property-Based Testing
- Use fast-check library integrated with Playwright
- Generate random invalid credentials for login tests
- Generate random filter combinations for search tests
- Generate random form data for validation tests

**Property-Based Testing Library:** fast-check (already in devDependencies)

**Test Annotation Format:** Each property-based test MUST include:
```typescript
// **Feature: e2e-test-expansion, Property {number}: {property_text}**
```

### E2E Test Patterns
- Page Object Model for maintainability
- Shared fixtures for test data
- Parallel test execution where possible
- Isolated test state (each test starts fresh)

### Test Data Management
- Use seeded test database for consistent state
- Clean up test data after each test suite
- Mock external services (AI copilot) for deterministic results
