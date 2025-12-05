# Testing Guide

## Overview

The Patient Deterioration Prediction System includes comprehensive test coverage with multiple testing strategies:

- **Unit Tests**: Test individual functions and components in isolation
- **Property-Based Tests**: Verify universal properties across randomly generated inputs
- **Integration Tests**: Test interactions between multiple components
- **End-to-End Tests**: Validate complete user workflows in a browser

## Test Framework Stack

- **Vitest**: Fast unit test runner with native ESM support
- **Testing Library**: React component testing utilities
- **Playwright**: End-to-end browser testing
- **fast-check**: Property-based testing library
- **Supertest**: HTTP assertion library for API testing
- **Happy-DOM**: Lightweight DOM implementation for unit tests

## Running Tests

### Unit Tests

```bash
# Run all unit tests once
npm run test -- --run

# Run tests in watch mode (auto-rerun on file changes)
npm run test:watch

# Run tests with coverage report
npm run test:coverage -- --run

# Run specific test file
npm run test -- --run server/__tests__/routes.test.ts

# Run tests matching a pattern
npm run test -- --run --grep "security"
```

### End-to-End Tests

```bash
# Run all E2E tests
npm run test:e2e

# Run E2E tests with interactive UI
npm run test:e2e:ui

# Run specific E2E test file
npm run test:e2e -- e2e/patient-monitoring.spec.ts

# Run E2E tests in headed mode (see browser)
npm run test:e2e -- --headed

# Debug E2E tests
npm run test:e2e -- --debug
```

### Type Checking

```bash
# Run TypeScript type checking
npm run check
```

## Test Structure

### Backend Tests (`server/__tests__/`)

**API Route Tests** (`routes.test.ts`)
- Tests all REST endpoints
- Validates request/response formats
- Tests authentication and authorization
- Tests error handling

**Authentication Tests** (`auth.test.ts`)
- Login with valid/invalid credentials
- Registration validation
- Session management
- Logout functionality

**Storage Tests** (`storage.test.ts`)
- Patient data retrieval
- Alert management
- Ward summary calculations
- Data filtering and sorting

**WebSocket Tests** (`websocket.test.ts`)
- Connection establishment
- Message broadcasting
- Authentication requirements
- Connection cleanup

**AI Copilot Tests** (`ai-copilot.test.ts`)
- Patient insights generation (mocked)
- Scenario simulation (mocked)
- Error handling

**Middleware Tests** (`middleware/__tests__/`)
- Security middleware (headers, CORS, CSRF, sanitization)
- Logging middleware (request logging, error logging)
- Validation middleware (input validation, error messages)

### Frontend Tests

**Component Tests** (`client/src/components/__tests__/`)
- `patient-card.test.tsx`: Patient card rendering and interactions
- `vitals-chart.test.tsx`: Chart rendering with various data
- `alert-panel.test.tsx`: Alert list and acknowledgment

**Page Tests** (`client/src/pages/__tests__/`)
- `dashboard.test.tsx`: Dashboard rendering, loading states, real-time updates
- `patient-detail.test.tsx`: Patient detail display, AI insights, scenario simulator

**Utility Tests** (`client/src/__tests__/utils/`)
- `test-utils.test.tsx`: Test utility functions
- Custom render function validation

### End-to-End Tests (`e2e/`)

**Patient Monitoring Workflow** (`patient-monitoring.spec.ts`)
- Login → Dashboard → Patient Detail navigation
- Real-time vital signs updates
- Page navigation and state persistence

**Alert Management Workflow** (`user-workflows.spec.ts`)
- Viewing alerts on dashboard
- Acknowledging alerts
- Alert filtering and sorting

**AI Copilot Workflow** (`user-workflows.spec.ts`)
- Generating patient insights
- Running scenario simulations
- Error handling

## Property-Based Tests

Property-based tests verify that certain properties hold true across all valid inputs by generating hundreds of random test cases.

### Security Properties

**Property 1: Security headers presence**
- Verifies all HTTP responses include required security headers
- Tests: X-Frame-Options, X-Content-Type-Options, X-XSS-Protection, Strict-Transport-Security

**Property 2: CORS origin validation**
- Verifies only allowed origins can make cross-origin requests
- Tests with random origins, both allowed and disallowed

**Property 3: CSRF token validation**
- Verifies state-changing requests require valid CSRF tokens
- Tests with valid tokens, invalid tokens, and missing tokens

**Property 4: Input sanitization**
- Verifies malicious input patterns are sanitized
- Tests with XSS attempts, SQL injection patterns, script tags

**Property 5: WebSocket authentication requirement**
- Verifies unauthenticated WebSocket connections are rejected
- Tests with valid sessions, invalid sessions, and no session

### Logging Properties

**Property 6: Request logging completeness**
- Verifies all requests are logged with required fields
- Tests: timestamp, method, path, status code, duration

**Property 7: Error logging with context**
- Verifies errors are logged with full context and sent to Sentry
- Tests with various error types and request contexts

**Property 8: Structured log format consistency**
- Verifies all logs follow consistent JSON structure
- Tests log parsing and field presence

### Validation Properties

**Property 9: Invalid parameter rejection**
- Verifies requests with invalid parameters are rejected
- Tests with wrong types, out of range values, invalid formats

**Property 10: Missing field error messages**
- Verifies descriptive error messages for missing required fields
- Tests with various combinations of missing fields

**Property 11: Validated data passthrough**
- Verifies route handlers receive validated and sanitized data
- Tests that raw input is never passed to handlers

### Running Property Tests

Property tests are included in the regular test suite:

```bash
# Run all tests including property tests
npm run test -- --run

# Run only property tests (by file pattern)
npm run test -- --run --grep "property"

# Each property test runs 100+ iterations by default
```

## Test Utilities

### Backend Test Helpers (`server/__tests__/utils/test-helpers.ts`)

**Mock Data Factories**
```typescript
// Create mock patient with optional overrides
const patient = createMockPatient({ riskScore: 8 });

// Create mock alert
const alert = createMockAlert({ severity: 'high' });

// Create mock vital signs
const vitals = createMockVitalSigns({ heartRate: 120 });
```

**WebSocket Utilities**
```typescript
// Create mock WebSocket
const ws = createMockWebSocket();

// Simulate WebSocket message
simulateWebSocketMessage(ws, { type: 'update', data: patient });
```

**API Testing Utilities**
```typescript
// Create authenticated request
const request = createAuthenticatedRequest(app);
await request.get('/api/patients').expect(200);

// Mock AI service responses
mockAIService({ insights: 'Patient condition stable' });
```

### Frontend Test Helpers (`client/src/__tests__/utils/test-utils.tsx`)

**Custom Render Function**
```typescript
// Render component with all providers
renderWithProviders(<Dashboard />, {
  initialRoute: '/dashboard',
  user: mockUser
});
```

**User Event Utilities**
```typescript
// Setup user event utilities
const user = setupUser();
await user.click(screen.getByRole('button'));
await user.type(screen.getByRole('textbox'), 'search term');
```

**Mock Data Generators**
```typescript
// Generate multiple mock patients
const patients = generateMockPatients(10);

// Generate multiple mock alerts
const alerts = generateMockAlerts(5);
```

## Coverage Targets

The project maintains minimum **70% coverage** for:
- Lines
- Functions
- Branches
- Statements

### Viewing Coverage Reports

```bash
# Generate coverage report
npm run test:coverage -- --run

# Coverage report is displayed in terminal
# HTML report is generated in coverage/ directory
```

### Coverage by Area

**Backend Coverage**
- API routes: >80%
- Middleware: >90%
- Storage layer: >85%
- AI copilot: >70% (mocked external calls)

**Frontend Coverage**
- Components: >75%
- Pages: >70%
- Utilities: >85%

## Writing Tests

### Unit Test Example

```typescript
import { describe, it, expect } from 'vitest';
import { calculateRiskScore } from './risk-calculator';

describe('Risk Calculator', () => {
  it('should calculate high risk for abnormal vitals', () => {
    const vitals = {
      heartRate: 130,
      bloodPressure: { systolic: 85, diastolic: 55 },
      temperature: 38.5,
      respiratoryRate: 28,
      oxygenSaturation: 88
    };
    
    const score = calculateRiskScore(vitals);
    expect(score).toBeGreaterThan(7);
  });
});
```

### Property-Based Test Example

```typescript
import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import { sanitizeInput } from './sanitizer';

// Feature: production-readiness, Property 4: Input sanitization
describe('Input Sanitization Property', () => {
  it('should remove script tags from any input', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string(),
        async (input) => {
          const maliciousInput = `${input}<script>alert('xss')</script>`;
          const sanitized = sanitizeInput(maliciousInput);
          expect(sanitized).not.toContain('<script>');
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Component Test Example

```typescript
import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/__tests__/utils/test-utils';
import { PatientCard } from './patient-card';

describe('PatientCard', () => {
  it('should display patient information', () => {
    const patient = {
      id: '1',
      name: 'John Doe',
      age: 45,
      riskLevel: 'high'
    };
    
    renderWithProviders(<PatientCard patient={patient} />);
    
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('45')).toBeInTheDocument();
    expect(screen.getByText(/high/i)).toBeInTheDocument();
  });
});
```

### E2E Test Example

```typescript
import { test, expect } from '@playwright/test';

test('patient monitoring workflow', async ({ page }) => {
  // Login
  await page.goto('/');
  await page.fill('[name="username"]', 'testuser');
  await page.fill('[name="password"]', 'password');
  await page.click('button[type="submit"]');
  
  // Navigate to patient detail
  await page.click('text=John Doe');
  
  // Verify patient details are displayed
  await expect(page.locator('text=Vital Signs')).toBeVisible();
  await expect(page.locator('text=Risk Score')).toBeVisible();
});
```

## Continuous Integration

Tests run automatically on every push and pull request via GitHub Actions:

1. **Linting**: TypeScript type checking
2. **Unit Tests**: All Vitest tests including property tests
3. **E2E Tests**: Playwright tests in headless mode
4. **Coverage**: Coverage reports uploaded to CI

### CI Configuration

See `.github/workflows/ci-cd.yml` for full pipeline configuration.

## Troubleshooting

### Common Issues

**Tests timing out**
- Increase timeout in test file: `test('...', { timeout: 10000 })`
- Check for unresolved promises or missing awaits

**WebSocket tests failing**
- Ensure WebSocket server is properly mocked
- Check for connection cleanup in afterEach hooks

**E2E tests failing**
- Verify development server is running
- Check for race conditions with waitFor utilities
- Ensure test data is properly seeded

**Property tests failing**
- Review the counterexample provided by fast-check
- Check if generators are producing valid inputs
- Verify property logic is correct

### Debug Mode

```bash
# Run tests with verbose output
npm run test -- --run --reporter=verbose

# Run single test file in debug mode
npm run test -- --run --no-coverage path/to/test.ts

# Debug E2E tests
npm run test:e2e -- --debug
```

## Best Practices

1. **Test Behavior, Not Implementation**: Focus on what the code does, not how it does it
2. **Use Descriptive Test Names**: Test names should clearly describe what is being tested
3. **Keep Tests Independent**: Each test should be able to run in isolation
4. **Mock External Dependencies**: Mock API calls, databases, and external services
5. **Test Edge Cases**: Include tests for boundary conditions and error cases
6. **Maintain Test Coverage**: Aim for >70% coverage on all new code
7. **Use Property Tests for Universal Rules**: Use property-based testing for properties that should hold across all inputs
8. **Clean Up After Tests**: Use afterEach hooks to clean up state and connections

## Resources

- [Vitest Documentation](https://vitest.dev/)
- [Testing Library Documentation](https://testing-library.com/)
- [Playwright Documentation](https://playwright.dev/)
- [fast-check Documentation](https://fast-check.dev/)
- [Property-Based Testing Guide](https://fast-check.dev/docs/introduction/)
