/**
 * @vitest-environment node
 * @vitest-pool forks
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import express, { Express } from 'express';
import request from 'supertest';
import * as fc from 'fast-check';
import { createServer, Server as HttpServer } from 'http';
import session from 'express-session';
import cookieParser from 'cookie-parser';
import {
  helmetMiddleware,
  corsMiddleware,
  rateLimiter,
  sanitizeInput,
  csrfProtection,
  attachCsrfToken,
} from '../security';

describe('Security Middleware Property Tests', () => {
  let app: Express;
  let server: HttpServer;

  beforeAll(() => {
    app = express();
    server = createServer(app);

    // Apply security middleware
    app.use(helmetMiddleware);
    app.use(corsMiddleware);
    app.use(cookieParser());
    app.use(express.json());
    app.use(express.urlencoded({ extended: false }));
    app.use(sanitizeInput);

    // Session setup for CSRF
    app.use(
      session({
        secret: 'test-secret',
        resave: false,
        saveUninitialized: false,
      })
    );

    // Test routes
    app.get('/api/test', (req, res) => {
      res.json({ message: 'success' });
    });

    app.post('/api/test', csrfProtection, (req, res) => {
      res.json({ message: 'success', body: req.body });
    });

    app.get('/api/csrf-token', csrfProtection, attachCsrfToken, (req, res) => {
      res.json({ csrfToken: res.locals.csrfToken });
    });
  });

  afterAll(() => {
    server.close();
  });

  // Feature: production-readiness, Property 1: Security headers presence
  it('Property 1: all HTTP responses include security headers', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          method: fc.constantFrom('GET', 'POST', 'PUT', 'DELETE'),
          path: fc.constantFrom('/api/test', '/api/health', '/api/patients'),
        }),
        async ({ method, path }) => {
          const response = await request(app)[method.toLowerCase()](path);
          
          // Verify security headers are present
          expect(response.headers['x-frame-options']).toBeDefined();
          expect(response.headers['x-content-type-options']).toBeDefined();
          expect(response.headers['x-xss-protection']).toBeDefined();
          
          // Helmet sets these headers
          expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
          expect(response.headers['x-content-type-options']).toBe('nosniff');
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: production-readiness, Property 2: CORS origin validation
  it('Property 2: CORS validates origins correctly', async () => {
    const allowedOrigins = ['http://localhost:3000', 'http://localhost:5000'];
    const disallowedOrigins = [
      'http://evil.com',
      'http://malicious.org',
      'https://attacker.net',
    ];

    await fc.assert(
      fc.asyncProperty(
        fc.record({
          origin: fc.constantFrom(...allowedOrigins),
          path: fc.constantFrom('/api/test', '/api/health'),
        }),
        async ({ origin, path }) => {
          const response = await request(app)
            .get(path)
            .set('Origin', origin);
          
          // Allowed origins should get CORS headers
          expect(response.headers['access-control-allow-origin']).toBe(origin);
          expect(response.headers['access-control-allow-credentials']).toBe('true');
        }
      ),
      { numRuns: 50 }
    );

    // Test disallowed origins
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          origin: fc.constantFrom(...disallowedOrigins),
          path: fc.constantFrom('/api/test', '/api/health'),
        }),
        async ({ origin, path }) => {
          const response = await request(app)
            .get(path)
            .set('Origin', origin);
          
          // Disallowed origins should not get the origin in CORS header
          expect(response.headers['access-control-allow-origin']).not.toBe(origin);
        }
      ),
      { numRuns: 50 }
    );
  });

  // Feature: production-readiness, Property 3: CSRF token validation
  it('Property 3: CSRF protection rejects requests without valid tokens', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          data: fc.record({
            message: fc.string(),
            value: fc.integer(),
          }),
        }),
        async ({ data }) => {
          // Request without CSRF token should be rejected
          const responseWithoutToken = await request(app)
            .post('/api/test')
            .send(data);
          
          expect(responseWithoutToken.status).toBe(403);

          // Use agent to maintain session for CSRF token
          const agent = request.agent(app);
          
          // Get CSRF token with session
          const tokenResponse = await agent.get('/api/csrf-token');
          const csrfToken = tokenResponse.body.csrfToken;

          // Request with valid CSRF token should succeed
          const responseWithToken = await agent
            .post('/api/test')
            .set('csrf-token', csrfToken)
            .send(data);
          
          expect(responseWithToken.status).toBe(200);
        }
      ),
      { numRuns: 50 }
    );
  });

  // Feature: production-readiness, Property 4: Input sanitization
  it('Property 4: input sanitization removes malicious content', async () => {
    const maliciousPatterns = [
      '<script>alert("xss")</script>',
      'javascript:alert(1)',
      '<img src=x onerror=alert(1)>',
      '<iframe src="javascript:alert(1)">',
      'onclick=alert(1)',
      'onload=alert(1)',
    ];

    await fc.assert(
      fc.asyncProperty(
        fc.record({
          maliciousInput: fc.constantFrom(...maliciousPatterns),
          cleanInput: fc.string(),
        }),
        async ({ maliciousInput, cleanInput }) => {
          // Use agent to maintain session for CSRF token
          const agent = request.agent(app);
          
          // Get CSRF token with session
          const tokenResponse = await agent.get('/api/csrf-token');
          const csrfToken = tokenResponse.body.csrfToken;

          const data = {
            message: maliciousInput,
            clean: cleanInput,
          };

          const response = await agent
            .post('/api/test')
            .set('csrf-token', csrfToken)
            .send(data);

          // Verify malicious content is sanitized
          const sanitizedMessage = response.body.body.message;
          
          // Should not contain script tags
          expect(sanitizedMessage).not.toContain('<script');
          expect(sanitizedMessage).not.toContain('</script>');
          
          // Should not contain javascript: protocol
          expect(sanitizedMessage.toLowerCase()).not.toContain('javascript:');
          
          // Should not contain event handlers
          expect(sanitizedMessage.toLowerCase()).not.toContain('onclick=');
          expect(sanitizedMessage.toLowerCase()).not.toContain('onload=');
          expect(sanitizedMessage.toLowerCase()).not.toContain('onerror=');
        }
      ),
      { numRuns: 50 }
    );
  });
});
