# Security Guide

## Overview

The Patient Deterioration Prediction System implements multiple layers of security following defense-in-depth principles. This document outlines the security features, configuration, and best practices.

## Security Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Client Request                           │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│              Security Middleware Layer                       │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  1. Helmet (Security Headers)                          │ │
│  │  2. CORS (Origin Validation)                           │ │
│  │  3. Rate Limiting (IP-based)                           │ │
│  │  4. Input Sanitization                                 │ │
│  │  5. CSRF Protection                                    │ │
│  │  6. Request Validation                                 │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│              Application Routes                              │
└─────────────────────────────────────────────────────────────┘
```

## Security Features

### 1. Security Headers (Helmet)

Helmet sets various HTTP headers to protect against common web vulnerabilities.

**Headers Set:**
- `X-Frame-Options: DENY` - Prevents clickjacking attacks
- `X-Content-Type-Options: nosniff` - Prevents MIME-type sniffing
- `X-XSS-Protection: 1; mode=block` - Enables browser XSS protection
- `Strict-Transport-Security` - Enforces HTTPS in production
- `Content-Security-Policy` - Controls resource loading

**Configuration:**
```typescript
// server/middleware/security.ts
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));
```

**Testing:**
All responses are verified to include security headers via property-based tests.

### 2. CORS (Cross-Origin Resource Sharing)

CORS middleware validates request origins against an allowed list.

**Configuration:**
```typescript
// Environment variable
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5000,https://yourdomain.com

// server/middleware/security.ts
app.use(cors({
  origin: (origin, callback) => {
    const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [];
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
```

**Best Practices:**
- Only add trusted domains to `ALLOWED_ORIGINS`
- Use specific origins, avoid wildcards in production
- Enable credentials only when necessary

### 3. Rate Limiting

Rate limiting prevents abuse and DoS attacks by limiting request frequency.

**Limits:**
- **General Endpoints**: 100 requests per 15 minutes per IP
- **AI Endpoints**: 20 requests per hour per IP

**Configuration:**
```typescript
// server/middleware/security.ts
import rateLimit from 'express-rate-limit';

// General rate limiter
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  message: 'Too many requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});

// AI endpoint rate limiter
const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20, // 20 requests per window
  message: 'Too many AI requests, please try again later',
});

app.use('/api/', generalLimiter);
app.use('/api/copilot', aiLimiter);
```

**Monitoring:**
- Rate limit hits are logged
- Alerts trigger when abuse is detected (>10 hits per IP per hour)

### 4. CSRF Protection

CSRF (Cross-Site Request Forgery) protection prevents unauthorized state-changing requests.

**Configuration:**
```typescript
// server/index.ts
import csrf from 'csurf';
import cookieParser from 'cookie-parser';

app.use(cookieParser());
app.use(csrf({ cookie: true }));

// CSRF token endpoint
app.get('/api/csrf-token', (req, res) => {
  res.json({ csrfToken: req.csrfToken() });
});
```

**Usage:**
1. Frontend fetches CSRF token from `/api/csrf-token`
2. Token is included in state-changing requests (POST, PUT, DELETE)
3. Server validates token before processing request

**Protected Methods:**
- POST
- PUT
- DELETE
- PATCH

**Exempt Routes:**
- GET requests (read-only)
- Public endpoints (login, registration)

### 5. Input Validation & Sanitization

All user input is validated and sanitized before processing.

**Validation Middleware:**
```typescript
// server/middleware/validation.ts
import { body, param, query, validationResult } from 'express-validator';

// Example: Patient ID validation
export const validatePatientId = [
  param('id').isString().trim().notEmpty(),
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    next();
  }
];
```

**Sanitization:**
- HTML tags stripped from input
- SQL injection patterns removed
- XSS attempts neutralized
- Maximum length enforcement

**Validation Rules:**
- Type checking (string, number, boolean)
- Format validation (email, URL, date)
- Range validation (min, max)
- Required field checking

### 6. WebSocket Authentication

WebSocket connections require authentication before message exchange.

**Implementation:**
```typescript
// server/index.ts
wss.on('connection', async (ws, request) => {
  const authenticatedWs = await authenticateWebSocket(ws, request);
  
  if (!authenticatedWs.isAuthenticated) {
    ws.close(1008, 'Authentication required');
    return;
  }
  
  // Connection authenticated, proceed with message handling
});
```

**Authentication Flow:**
1. Client establishes WebSocket connection
2. Server extracts session from request
3. Session is validated
4. Unauthenticated connections are closed immediately

### 7. Session Management

Secure session management with encrypted cookies.

**Configuration:**
```typescript
// server/index.ts
import session from 'express-session';

app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production', // HTTPS only in production
    httpOnly: true, // Prevents JavaScript access
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    sameSite: 'strict' // CSRF protection
  }
}));
```

**Best Practices:**
- Use strong session secrets (min 32 characters)
- Rotate session secrets periodically
- Set appropriate session expiration
- Use secure cookies in production (HTTPS)

## Environment Variables

### Required Security Variables

```bash
# Session encryption key (required in production)
# Generate with: openssl rand -base64 32
SESSION_SECRET=your-secure-session-secret-min-32-characters

# CSRF token secret (required in production)
# Generate with: openssl rand -base64 32
CSRF_SECRET=your-secure-csrf-secret-min-32-characters

# Allowed CORS origins (comma-separated)
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5000,https://yourdomain.com
```

### Generating Secure Secrets

**Using OpenSSL:**
```bash
openssl rand -base64 32
```

**Using Node.js:**
```javascript
require('crypto').randomBytes(32).toString('base64')
```

**Using Python:**
```python
import secrets
secrets.token_urlsafe(32)
```

## Security Best Practices

### 1. Secrets Management

**DO:**
- Store secrets in environment variables
- Use different secrets for each environment
- Rotate secrets periodically
- Use secret management services (AWS Secrets Manager, HashiCorp Vault)

**DON'T:**
- Commit secrets to version control
- Share secrets via email or chat
- Use default or weak secrets
- Reuse secrets across applications

### 2. HTTPS Configuration

**Production Requirements:**
- Always use HTTPS in production
- Enable HSTS (Strict-Transport-Security)
- Use valid SSL/TLS certificates
- Disable insecure protocols (TLS 1.0, 1.1)

**Configuration:**
```typescript
// Enforce HTTPS in production
if (process.env.NODE_ENV === 'production') {
  app.use((req, res, next) => {
    if (req.header('x-forwarded-proto') !== 'https') {
      res.redirect(`https://${req.header('host')}${req.url}`);
    } else {
      next();
    }
  });
}
```

### 3. Database Security

**Best Practices:**
- Use parameterized queries (Drizzle ORM handles this)
- Implement least privilege access
- Encrypt sensitive data at rest
- Use SSL/TLS for database connections
- Regular security audits

**Connection Security:**
```typescript
// Use SSL for database connections in production
const db = drizzle(new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : false
}));
```

### 4. API Security

**Authentication:**
- Require authentication for sensitive endpoints
- Use session-based authentication
- Implement proper logout functionality
- Validate session on every request

**Authorization:**
- Implement role-based access control (RBAC)
- Validate user permissions before operations
- Log authorization failures

**Input Validation:**
- Validate all input on the server side
- Never trust client-side validation alone
- Use allowlists over denylists
- Sanitize output to prevent XSS

### 5. Error Handling

**DO:**
- Log errors with full context
- Send generic error messages to clients
- Use error tracking (Sentry)
- Monitor error rates

**DON'T:**
- Expose stack traces to clients
- Include sensitive data in error messages
- Ignore errors silently
- Return detailed error information in production

**Example:**
```typescript
// Good: Generic error message
res.status(500).json({ error: 'Internal server error' });

// Bad: Detailed error message
res.status(500).json({ error: error.message, stack: error.stack });
```

## Security Testing

### Property-Based Security Tests

The application includes property-based tests that verify security properties across hundreds of random inputs:

**Security Properties Tested:**
1. Security headers presence on all responses
2. CORS origin validation
3. CSRF token validation
4. Input sanitization
5. WebSocket authentication

**Running Security Tests:**
```bash
# Run all tests including security property tests
npm run test -- --run

# Run only security-related tests
npm run test -- --run --grep "security"
```

### Manual Security Testing

**CSRF Testing:**
```bash
# Attempt request without CSRF token (should fail)
curl -X POST http://localhost:5000/api/alerts/1/acknowledge \
  -H "Content-Type: application/json" \
  -d '{"acknowledged": true}'

# Expected: 403 Forbidden
```

**Rate Limit Testing:**
```bash
# Send multiple requests rapidly
for i in {1..150}; do
  curl http://localhost:5000/api/patients
done

# Expected: 429 Too Many Requests after 100 requests
```

**XSS Testing:**
```bash
# Attempt XSS injection
curl -X POST http://localhost:5000/api/patients \
  -H "Content-Type: application/json" \
  -d '{"name": "<script>alert(\"xss\")</script>"}'

# Expected: Script tags removed from response
```

## Incident Response

### Security Incident Checklist

1. **Identify**: Detect and confirm security incident
2. **Contain**: Isolate affected systems
3. **Investigate**: Analyze logs and determine scope
4. **Remediate**: Fix vulnerability and restore service
5. **Document**: Record incident details and lessons learned
6. **Notify**: Inform stakeholders if required

### Monitoring & Alerts

**Monitor For:**
- Unusual rate limit hits
- Failed authentication attempts
- CSRF token validation failures
- Input sanitization triggers
- WebSocket authentication failures

**Alert Thresholds:**
- >10 rate limit hits per IP per hour
- >5 failed login attempts per user per hour
- >100 CSRF validation failures per hour
- Any critical errors in production

### Logging

All security events are logged with full context:

```json
{
  "timestamp": "2024-12-02T21:45:00.000Z",
  "level": "warn",
  "message": "Rate limit exceeded",
  "ip": "192.168.1.1",
  "endpoint": "/api/patients",
  "userId": "user123"
}
```

## Compliance

### HIPAA Considerations

While this application is a demonstration system, production healthcare applications must comply with HIPAA:

**Required:**
- Encrypt data in transit (HTTPS/TLS)
- Encrypt data at rest
- Implement access controls
- Maintain audit logs
- Business Associate Agreements (BAAs)
- Regular security assessments

**Additional Measures:**
- PHI data encryption
- Audit trail for all PHI access
- Automatic session timeout
- Strong password requirements
- Multi-factor authentication

### GDPR Considerations

For European users, consider GDPR requirements:

**Required:**
- User consent for data processing
- Right to access personal data
- Right to deletion (right to be forgotten)
- Data portability
- Privacy by design
- Data breach notification (72 hours)

## Security Updates

### Dependency Management

**Regular Updates:**
```bash
# Check for security vulnerabilities
npm audit

# Fix vulnerabilities automatically
npm audit fix

# Update dependencies
npm update
```

**Monitoring:**
- Enable GitHub Dependabot alerts
- Review security advisories regularly
- Test updates in staging before production

### Security Patches

**Process:**
1. Monitor security advisories
2. Assess impact and severity
3. Test patches in staging
4. Deploy to production
5. Verify fix effectiveness
6. Document changes

## Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/)
- [Node.js Security Best Practices](https://nodejs.org/en/docs/guides/security/)
- [Express Security Best Practices](https://expressjs.com/en/advanced/best-practice-security.html)
- [HIPAA Security Rule](https://www.hhs.gov/hipaa/for-professionals/security/index.html)
- [GDPR Official Text](https://gdpr-info.eu/)

## Contact

For security concerns or to report vulnerabilities, please contact the security team immediately.
