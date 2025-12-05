import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fc from 'fast-check';
import {
  validateConfig,
  getMissingOptionalConfig,
  getMissingRequiredConfig,
  isDemoMode,
  configVariables,
  type ConfigValidationResult,
} from '../lib/config';

describe('Configuration Validation', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    // Reset environment before each test
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('Basic Configuration Tests', () => {
    it('should identify demo mode when DATABASE_URL is not set', () => {
      delete process.env.DATABASE_URL;
      expect(isDemoMode()).toBe(true);
    });

    it('should not be in demo mode when DATABASE_URL is set', () => {
      process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
      expect(isDemoMode()).toBe(false);
    });

    it('should return validation result with correct structure', () => {
      const result = validateConfig();
      
      expect(result).toHaveProperty('isValid');
      expect(result).toHaveProperty('errors');
      expect(result).toHaveProperty('warnings');
      expect(result).toHaveProperty('info');
      expect(Array.isArray(result.errors)).toBe(true);
      expect(Array.isArray(result.warnings)).toBe(true);
      expect(Array.isArray(result.info)).toBe(true);
    });
  });

  /**
   * Feature: project-polish, Property 2: Missing configuration logging
   * Validates: Requirements 5.3
   * 
   * Property: For any optional environment variable that is not set,
   * the system SHALL log an informative message during startup
   * indicating the feature is disabled.
   */
  describe('Property 2: Missing configuration logging', () => {
    // Get all optional config variables
    const optionalVariables = configVariables.filter(v => !v.required);

    it('should include info message for each missing optional variable', async () => {
      await fc.assert(
        fc.property(
          // Generate a subset of optional variables to unset
          fc.subarray(optionalVariables, { minLength: 1 }),
          (variablesToUnset) => {
            // Clear the selected variables
            for (const variable of variablesToUnset) {
              delete process.env[variable.name];
            }

            // Validate configuration
            const result = validateConfig();

            // For each unset optional variable with a featureDisabled message,
            // there should be a corresponding info message
            for (const variable of variablesToUnset) {
              if (variable.featureDisabled) {
                const hasInfoMessage = result.info.some(
                  msg => msg.includes(variable.featureDisabled!) || 
                         msg.toLowerCase().includes(variable.name.toLowerCase())
                );
                expect(hasInfoMessage).toBe(true);
              }
            }

            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should not include info messages for set optional variables', async () => {
      await fc.assert(
        fc.property(
          // Generate a subset of optional variables to set
          fc.subarray(optionalVariables, { minLength: 1 }),
          (variablesToSet) => {
            // Set the selected variables with dummy values
            for (const variable of variablesToSet) {
              process.env[variable.name] = 'test-value-' + variable.name;
            }

            // Validate configuration
            const result = validateConfig();

            // For each set optional variable, there should NOT be a
            // featureDisabled info message
            for (const variable of variablesToSet) {
              if (variable.featureDisabled) {
                const hasDisabledMessage = result.info.some(
                  msg => msg === variable.featureDisabled
                );
                expect(hasDisabledMessage).toBe(false);
              }
            }

            // Clean up
            for (const variable of variablesToSet) {
              delete process.env[variable.name];
            }

            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should always include demo mode info when DATABASE_URL is not set', async () => {
      await fc.assert(
        fc.property(
          // Generate random states for other optional variables
          fc.record({
            OPENAI_API_KEY: fc.option(fc.string(), { nil: undefined }),
            SENTRY_DSN: fc.option(fc.string(), { nil: undefined }),
          }),
          (envState) => {
            // Ensure DATABASE_URL is not set
            delete process.env.DATABASE_URL;

            // Set other variables based on generated state
            if (envState.OPENAI_API_KEY !== undefined) {
              process.env.OPENAI_API_KEY = envState.OPENAI_API_KEY;
            } else {
              delete process.env.OPENAI_API_KEY;
            }

            if (envState.SENTRY_DSN !== undefined) {
              process.env.SENTRY_DSN = envState.SENTRY_DSN;
            } else {
              delete process.env.SENTRY_DSN;
            }

            const result = validateConfig();

            // Should always have demo mode info message
            const hasDemoModeMessage = result.info.some(
              msg => msg.toLowerCase().includes('demo mode') ||
                     msg.toLowerCase().includes('in-memory')
            );
            expect(hasDemoModeMessage).toBe(true);

            return true;
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Required Configuration Validation', () => {
    it('should report errors for missing required variables in production', () => {
      process.env.NODE_ENV = 'production';
      delete process.env.SESSION_SECRET;
      delete process.env.CSRF_SECRET;

      const result = validateConfig();

      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors.some(e => e.includes('SESSION_SECRET'))).toBe(true);
      expect(result.errors.some(e => e.includes('CSRF_SECRET'))).toBe(true);
    });

    it('should report warnings for missing required variables in development', () => {
      process.env.NODE_ENV = 'development';
      delete process.env.SESSION_SECRET;
      delete process.env.CSRF_SECRET;

      const result = validateConfig();

      // Should be valid in development (warnings only)
      expect(result.isValid).toBe(true);
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('should include setup instructions in error messages', () => {
      process.env.NODE_ENV = 'production';
      delete process.env.SESSION_SECRET;

      const result = validateConfig();

      const sessionError = result.errors.find(e => e.includes('SESSION_SECRET'));
      expect(sessionError).toBeDefined();
      expect(sessionError).toContain('openssl');
    });
  });

  describe('Helper Functions', () => {
    it('getMissingOptionalConfig should return correct list', () => {
      delete process.env.OPENAI_API_KEY;
      delete process.env.SENTRY_DSN;
      process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';

      const missing = getMissingOptionalConfig();

      expect(missing).toContain('OPENAI_API_KEY');
      expect(missing).toContain('SENTRY_DSN');
      expect(missing).not.toContain('DATABASE_URL');
    });

    it('getMissingRequiredConfig should return correct list', () => {
      delete process.env.SESSION_SECRET;
      delete process.env.CSRF_SECRET;

      const missing = getMissingRequiredConfig();

      expect(missing).toContain('SESSION_SECRET');
      expect(missing).toContain('CSRF_SECRET');
    });
  });
});
