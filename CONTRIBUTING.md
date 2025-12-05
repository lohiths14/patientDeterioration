# Contributing to Patient Deterioration Prediction System

Thank you for your interest in contributing! This document provides guidelines and instructions for contributing to the project.

## Code of Conduct

We are committed to providing a welcoming and inclusive environment. All contributors are expected to:

- Be respectful and considerate in all interactions
- Use welcoming and inclusive language
- Accept constructive criticism gracefully
- Focus on what is best for the community and project
- Show empathy towards other community members

Unacceptable behavior includes harassment, trolling, personal attacks, and publishing others' private information without permission.

## Getting Started

### Prerequisites

- Node.js 20.x or higher
- npm 10.x or higher
- Git

### Development Setup

```bash
# Fork and clone the repository
git clone https://github.com/your-username/patient-deterioration-system.git
cd patient-deterioration-system

# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Start development server
npm run dev
```

## Pull Request Process

### 1. Create a Branch

Create a feature branch from `main`:

```bash
git checkout main
git pull origin main
git checkout -b feature/your-feature-name
```

**Branch Naming Conventions:**
- `feature/` - New features
- `fix/` - Bug fixes
- `docs/` - Documentation changes
- `refactor/` - Code refactoring
- `test/` - Test additions or fixes

### 2. Make Your Changes

- Write clean, readable code
- Follow the coding standards (see below)
- Add tests for new functionality
- Update documentation as needed

### 3. Commit Your Changes

Write clear, descriptive commit messages:

```bash
# Good commit messages
git commit -m "Add patient risk score calculation"
git commit -m "Fix WebSocket reconnection on network failure"
git commit -m "Update API documentation for alerts endpoint"

# Bad commit messages
git commit -m "Fix stuff"
git commit -m "WIP"
git commit -m "Changes"
```

**Commit Message Format:**
- Use present tense ("Add feature" not "Added feature")
- Use imperative mood ("Fix bug" not "Fixes bug")
- Keep the first line under 72 characters
- Reference issues when applicable ("Fix #123")

### 4. Run Tests

Ensure all tests pass before submitting:

```bash
# Run type checking
npm run check

# Run unit tests
npm test -- --run

# Run E2E tests
npm run test:e2e

# Run tests with coverage
npm run test:coverage -- --run
```

### 5. Submit Pull Request

1. Push your branch to your fork
2. Open a Pull Request against `main`
3. Fill out the PR template completely
4. Link any related issues
5. Request review from maintainers

**PR Requirements:**
- All CI checks must pass
- Code coverage must not decrease
- At least one maintainer approval required
- No merge conflicts with `main`

## Coding Standards

### TypeScript

- Use TypeScript for all new code
- Enable strict mode
- Define explicit types (avoid `any`)
- Use interfaces for object shapes

```typescript
// Good
interface Patient {
  id: string;
  name: string;
  riskScore: number;
}

function getPatient(id: string): Patient {
  // ...
}

// Bad
function getPatient(id: any): any {
  // ...
}
```

### Code Style

- Use 2 spaces for indentation
- Use single quotes for strings
- Add trailing commas in multi-line arrays/objects
- Use semicolons

```typescript
// Good
const patient = {
  id: '123',
  name: 'John Doe',
  vitals: {
    heartRate: 72,
    bloodPressure: '120/80',
  },
};

// Bad
const patient = {
  id: "123",
  name: "John Doe",
  vitals: {
    heartRate: 72,
    bloodPressure: "120/80"
  }
}
```

### React Components

- Use functional components with hooks
- Use TypeScript for props
- Keep components focused and small
- Extract reusable logic into custom hooks

```typescript
// Good
interface PatientCardProps {
  patient: Patient;
  onSelect: (id: string) => void;
}

export function PatientCard({ patient, onSelect }: PatientCardProps) {
  return (
    <div onClick={() => onSelect(patient.id)}>
      <h3>{patient.name}</h3>
    </div>
  );
}
```

### File Organization

```
client/src/
├── components/     # Reusable UI components
├── pages/          # Page components
├── hooks/          # Custom React hooks
├── lib/            # Utilities and helpers
└── __tests__/      # Test utilities

server/
├── middleware/     # Express middleware
├── lib/            # Server utilities
└── __tests__/      # Server tests
```

### Naming Conventions

| Type | Convention | Example |
|------|------------|---------|
| Files | kebab-case | `patient-card.tsx` |
| Components | PascalCase | `PatientCard` |
| Functions | camelCase | `calculateRiskScore` |
| Constants | UPPER_SNAKE_CASE | `MAX_RETRY_COUNT` |
| Types/Interfaces | PascalCase | `PatientData` |

## Testing Requirements

All contributions must include appropriate tests.

### Unit Tests

- Test individual functions and components
- Use descriptive test names
- Cover edge cases and error conditions

```typescript
describe('calculateRiskScore', () => {
  it('should return high risk for abnormal vitals', () => {
    const vitals = { heartRate: 130, oxygenSaturation: 88 };
    expect(calculateRiskScore(vitals)).toBeGreaterThan(7);
  });

  it('should return low risk for normal vitals', () => {
    const vitals = { heartRate: 72, oxygenSaturation: 98 };
    expect(calculateRiskScore(vitals)).toBeLessThan(3);
  });
});
```

### Property-Based Tests

For universal properties, use fast-check:

```typescript
import * as fc from 'fast-check';

it('should always sanitize script tags', async () => {
  await fc.assert(
    fc.asyncProperty(fc.string(), async (input) => {
      const result = sanitize(`<script>${input}</script>`);
      expect(result).not.toContain('<script>');
    }),
    { numRuns: 100 }
  );
});
```

### E2E Tests

For user workflows, use Playwright:

```typescript
test('should display patient details', async ({ page }) => {
  await page.goto('/dashboard');
  await page.click('text=John Doe');
  await expect(page.locator('h1')).toContainText('John Doe');
});
```

### Coverage Requirements

- Minimum 70% coverage for new code
- All new features must have tests
- Bug fixes should include regression tests

## Documentation

### Code Comments

- Add JSDoc comments for public functions
- Explain complex logic with inline comments
- Keep comments up to date with code changes

```typescript
/**
 * Calculates the risk score for a patient based on vital signs.
 * @param vitals - The patient's current vital signs
 * @returns Risk score from 0 (low) to 10 (critical)
 */
function calculateRiskScore(vitals: VitalSigns): number {
  // ...
}
```

### README Updates

Update documentation when:
- Adding new features
- Changing configuration options
- Modifying API endpoints
- Updating dependencies

## Issue Reporting

### Bug Reports

Include:
- Clear description of the bug
- Steps to reproduce
- Expected vs actual behavior
- Environment details (OS, Node version, browser)
- Screenshots or error logs if applicable

### Feature Requests

Include:
- Clear description of the feature
- Use case and motivation
- Proposed implementation (optional)
- Any alternatives considered

## Questions?

- Check existing issues and documentation
- Open a discussion for general questions
- Contact maintainers for sensitive issues

---

Thank you for contributing to improving patient care through technology!
