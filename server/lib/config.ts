/**
 * Configuration validation and startup logging
 * 
 * This module validates environment configuration and logs informative
 * messages about missing optional variables and errors for required ones.
 */

import { logger } from './logger';

export interface ConfigValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  info: string[];
}

interface ConfigVariable {
  name: string;
  required: boolean;
  description: string;
  setupInstructions?: string;
  featureDisabled?: string;
}

// Define all configuration variables
const configVariables: ConfigVariable[] = [
  {
    name: 'DATABASE_URL',
    required: false,
    description: 'PostgreSQL connection string',
    featureDisabled: 'Database persistence disabled - running in demo mode with in-memory data',
  },
  {
    name: 'SESSION_SECRET',
    required: true,
    description: 'Session encryption secret',
    setupInstructions: 'Generate with: openssl rand -base64 32',
  },
  {
    name: 'CSRF_SECRET',
    required: true,
    description: 'CSRF token secret',
    setupInstructions: 'Generate with: openssl rand -base64 32',
  },
  {
    name: 'OPENAI_API_KEY',
    required: false,
    description: 'OpenAI API key for AI features',
    featureDisabled: 'AI Copilot features disabled - set OPENAI_API_KEY to enable',
  },
  {
    name: 'SENTRY_DSN',
    required: false,
    description: 'Sentry DSN for error tracking',
    featureDisabled: 'Error tracking disabled - set SENTRY_DSN to enable Sentry monitoring',
  },
];

/**
 * Validates environment configuration and returns validation results
 */
export function validateConfig(): ConfigValidationResult {
  const result: ConfigValidationResult = {
    isValid: true,
    errors: [],
    warnings: [],
    info: [],
  };

  const isProduction = process.env.NODE_ENV === 'production';

  for (const variable of configVariables) {
    const value = process.env[variable.name];
    const isSet = value !== undefined && value !== '';

    if (!isSet) {
      if (variable.required && isProduction) {
        // Required variable missing in production
        result.isValid = false;
        let errorMsg = `Missing required environment variable: ${variable.name}`;
        if (variable.setupInstructions) {
          errorMsg += `. ${variable.setupInstructions}`;
        }
        result.errors.push(errorMsg);
      } else if (variable.required && !isProduction) {
        // Required variable missing in development - warn but allow
        let warnMsg = `${variable.name} not set - using default value for development`;
        if (variable.setupInstructions) {
          warnMsg += `. For production: ${variable.setupInstructions}`;
        }
        result.warnings.push(warnMsg);
      } else if (variable.featureDisabled) {
        // Optional variable missing - log info about disabled feature
        result.info.push(variable.featureDisabled);
      }
    }
  }

  // Add demo mode info if DATABASE_URL is not set
  if (!process.env.DATABASE_URL) {
    result.info.push('📊 Demo Mode: Using in-memory storage with sample patient data');
    result.info.push('   To use persistent storage, set DATABASE_URL in your .env file');
  }

  return result;
}

/**
 * Logs configuration status at startup
 */
export function logConfigStatus(): void {
  const result = validateConfig();

  // Log header
  logger.info('='.repeat(50));
  logger.info('Configuration Status');
  logger.info('='.repeat(50));

  // Log errors (critical issues)
  for (const error of result.errors) {
    logger.error(`❌ ${error}`);
  }

  // Log warnings
  for (const warning of result.warnings) {
    logger.warn(`⚠️  ${warning}`);
  }

  // Log info about disabled features
  for (const info of result.info) {
    logger.info(`ℹ️  ${info}`);
  }

  // Log summary
  if (result.isValid) {
    logger.info('✅ Configuration validated successfully');
  } else {
    logger.error('❌ Configuration validation failed - check errors above');
    if (process.env.NODE_ENV === 'production') {
      logger.error('   See .env.example for required configuration');
    }
  }

  logger.info('='.repeat(50));
}

/**
 * Gets a list of missing optional configuration variables
 * Useful for testing
 */
export function getMissingOptionalConfig(): string[] {
  return configVariables
    .filter(v => !v.required && (!process.env[v.name] || process.env[v.name] === ''))
    .map(v => v.name);
}

/**
 * Gets a list of missing required configuration variables
 * Useful for testing
 */
export function getMissingRequiredConfig(): string[] {
  return configVariables
    .filter(v => v.required && (!process.env[v.name] || process.env[v.name] === ''))
    .map(v => v.name);
}

/**
 * Checks if the application is running in demo mode
 */
export function isDemoMode(): boolean {
  return !process.env.DATABASE_URL || process.env.DATABASE_URL === '';
}

export { configVariables };
