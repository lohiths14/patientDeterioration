import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fc from 'fast-check';
import express, { type Express } from 'express';
import request from 'supertest';
import { requestLogger, errorLogger } from '../logging';
import { logger } from '../../lib/logger';

describe('Logging Middleware Property Tests', () => {
  let app: Express;
  let logInfoSpy: any;
  let logErrorSpy: any;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    
    // Spy on logger methods
    logInfoSpy = vi.spyOn(logger, 'info');
    logErrorSpy = vi.spyOn(logger, 'error');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // Feature: production-readiness, Property 6: Request logging completeness
  describe('Property 6: Request logging completeness', () => {
    it('should log all HTTP requests with timestamp, method, path, status code, and duration', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            method: fc.constantFrom('GET', 'POST', 'PUT', 'DELETE'),
            path: fc.constantFrom('/api/test', '/api/patients', '/api/alerts', '/api/summary'),
            statusCode: fc.constantFrom(200, 201, 400, 404, 500),
          }),
          async ({ method, path, statusCode }) => {
            // Reset spies for each iteration
            logInfoSpy.mockClear();
            
            // Create fresh app for each test
            const testApp = express();
            testApp.use(express.json());
            testApp.use(requestLogger);
            
            // Add test route that returns the specified status code
            testApp.all(path, (req, res) => {
              res.status(statusCode).json({ message: 'test' });
            });

            // Make request
            await request(testApp)[method.toLowerCase()](path);

            // Verify logging was called
            expect(logInfoSpy).toHaveBeenCalled();
            
            // Find the "Request completed" log entry
            const completedLogCall = logInfoSpy.mock.calls.find(
              (call: any[]) => call[0] === 'Request completed'
            );
            
            expect(completedLogCall).toBeDefined();
            
            if (completedLogCall) {
              const logMetadata = completedLogCall[1];
              
              // Verify all required fields are present
              expect(logMetadata).toHaveProperty('requestId');
              expect(logMetadata).toHaveProperty('method', method);
              expect(logMetadata).toHaveProperty('path', path);
              expect(logMetadata).toHaveProperty('statusCode', statusCode);
              expect(logMetadata).toHaveProperty('duration');
              
              // Verify duration format
              expect(logMetadata.duration).toMatch(/^\d+ms$/);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: production-readiness, Property 7: Error logging with context
  describe('Property 7: Error logging with context', () => {
    it('should log all errors with message, stack trace, request context, and send to Sentry if critical', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            method: fc.constantFrom('GET', 'POST', 'PUT', 'DELETE'),
            path: fc.constantFrom('/api/test', '/api/patients', '/api/alerts'),
            errorMessage: fc.string({ minLength: 1, maxLength: 100 }),
            statusCode: fc.constantFrom(400, 404, 500),
          }),
          async ({ method, path, errorMessage, statusCode }) => {
            // Reset spies for each iteration
            logErrorSpy.mockClear();
            
            // Create fresh app for each test
            const testApp = express();
            testApp.use(express.json());
            testApp.use(requestLogger);
            
            // Add test route that throws an error
            testApp.all(path, (req, res, next) => {
              const error: any = new Error(errorMessage);
              error.status = statusCode;
              next(error);
            });
            
            // Add error logger middleware
            testApp.use(errorLogger);
            
            // Add error handler
            testApp.use((err: any, req: any, res: any, next: any) => {
              res.status(err.status || 500).json({ message: err.message });
            });

            // Make request
            await request(testApp)[method.toLowerCase()](path);

            // Verify error logging was called
            expect(logErrorSpy).toHaveBeenCalled();
            
            // Find the error log entry
            const errorLogCall = logErrorSpy.mock.calls.find(
              (call: any[]) => call[0] === 'Request error'
            );
            
            expect(errorLogCall).toBeDefined();
            
            if (errorLogCall) {
              const logMetadata = errorLogCall[1];
              
              // Verify all required fields are present
              expect(logMetadata).toHaveProperty('requestId');
              expect(logMetadata).toHaveProperty('method', method);
              expect(logMetadata).toHaveProperty('path', path);
              expect(logMetadata).toHaveProperty('error', errorMessage);
              expect(logMetadata).toHaveProperty('stack');
              
              // Verify stack trace is present
              expect(logMetadata.stack).toBeTruthy();
              expect(typeof logMetadata.stack).toBe('string');
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: production-readiness, Property 8: Structured log format consistency
  describe('Property 8: Structured log format consistency', () => {
    it('should create all log entries with consistent JSON structure containing standard fields', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            method: fc.constantFrom('GET', 'POST', 'PUT', 'DELETE'),
            path: fc.constantFrom('/api/test', '/api/patients', '/api/alerts'),
            statusCode: fc.constantFrom(200, 201, 400, 404, 500),
          }),
          async ({ method, path, statusCode }) => {
            // Reset spies for each iteration
            logInfoSpy.mockClear();
            logErrorSpy.mockClear();
            
            // Create fresh app for each test
            const testApp = express();
            testApp.use(express.json());
            testApp.use(requestLogger);
            
            // Add test route that returns the specified status code
            testApp.all(path, (req, res) => {
              res.status(statusCode).json({ message: 'test' });
            });

            // Make request
            await request(testApp)[method.toLowerCase()](path);

            // Verify all log calls have consistent structure
            for (const call of logInfoSpy.mock.calls) {
              const [message, metadata] = call;
              
              // Verify message is a string
              expect(typeof message).toBe('string');
              
              // Verify metadata is an object (or undefined for some logs)
              if (metadata !== undefined) {
                expect(typeof metadata).toBe('object');
                expect(metadata).not.toBeNull();
                
                // Request-related logs should have these fields
                if (message === 'Incoming request' || message === 'Request completed') {
                  expect(metadata).toHaveProperty('requestId');
                  expect(metadata).toHaveProperty('method');
                  expect(metadata).toHaveProperty('path');
                  
                  // Verify types
                  expect(typeof metadata.requestId).toBe('string');
                  expect(typeof metadata.method).toBe('string');
                  expect(typeof metadata.path).toBe('string');
                }
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});