# Environment Configuration Guide

## 🔧 Complete Environment Variables

This guide covers all environment variables needed for the enhanced Patient Deterioration Predictor system.

---

## Required Variables

### Database Configuration

```bash
# PostgreSQL Connection String
# Optional - System runs in demo mode without database
DATABASE_URL=postgresql://username:password@host:port/database_name

# Example for local PostgreSQL
DATABASE_URL=postgresql://postgres:password@localhost:5432/patient_deterioration

# Example for Neon (Serverless PostgreSQL)
DATABASE_URL=postgresql://user:password@ep-xxx.us-east-2.aws.neon.tech/neondb?sslmode=require
```

### Session Security

```bash
# Session Secret (REQUIRED for production)
# Generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
SESSION_SECRET=your_32_character_random_string_here

# CSRF Protection Secret (REQUIRED for production)
CSRF_SECRET=your_csrf_secret_random_string_here
```

---

## Optional Variables (Enhanced Features)

### Redis Caching Layer

```bash
# Redis Connection URL
# Optional - Falls back to in-memory cache if not configured
REDIS_URL=redis://localhost:6379

# Redis with password
REDIS_URL=redis://:password@localhost:6379

# Redis Cloud/Hosted
REDIS_URL=redis://username:password@host:port

# Redis Cluster (for horizontal scaling)
REDIS_URL=redis://host1:6379,host2:6379,host3:6379
```

**Benefits when configured:**
- 80-95% cache hit rate
- 10-100x faster data retrieval
- Reduced database load
- Distributed session storage
- Rate limiting support

**Without Redis:**
- System uses in-memory cache
- Limited to single-server deployment
- Cache doesn't persist across restarts

---

### OpenAI Vision API (Computer Vision)

```bash
# OpenAI API Key for medical image analysis
# Optional - Vision analysis features disabled without it
OPENAI_API_KEY=sk-proj-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Get your API key from: https://platform.openai.com/api-keys
```

**Features enabled when configured:**
- X-ray analysis
- ECG interpretation
- Lab report extraction
- Medical image findings
- Comparative analysis

**Without OpenAI API:**
- Vision endpoints return fallback responses
- Manual review required for medical images
- Other ML features still work normally

---

### Twilio (SMS/Voice Alerts)

```bash
# Twilio Account SID
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Twilio Auth Token
TWILIO_AUTH_TOKEN=your_auth_token_here

# Twilio Phone Number (for sending alerts)
TWILIO_PHONE_NUMBER=+1234567890

# Get credentials from: https://console.twilio.com
```

**Features enabled:**
- Emergency SMS alerts
- Voice call notifications
- Multi-channel alerting

---

### Error Monitoring (Sentry)

```bash
# Sentry DSN for error tracking
# Optional - Errors logged to console without it
SENTRY_DSN=https://xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx@sentry.io/xxxxxxx

# Sentry Environment
SENTRY_ENVIRONMENT=production

# Get DSN from: https://sentry.io
```

**Benefits:**
- Real-time error tracking
- Performance monitoring
- Issue aggregation
- Release tracking

---

## Development vs Production

### Development (.env.local)

```bash
# Database - Optional
# DATABASE_URL=postgresql://localhost:5432/patient_deterioration_dev

# Redis - Optional
# REDIS_URL=redis://localhost:6379

# OpenAI - Optional (for testing vision features)
# OPENAI_API_KEY=sk-proj-xxx

# Session (development defaults work)
SESSION_SECRET=dev_secret_key_change_in_production

# Node Environment
NODE_ENV=development

# Server Port
PORT=5000
```

### Production (.env)

```bash
# Database - Recommended
DATABASE_URL=postgresql://user:pass@production-host:5432/dbname?sslmode=require

# Redis - Highly Recommended
REDIS_URL=redis://:password@production-redis:6379

# OpenAI - Optional
OPENAI_API_KEY=sk-proj-production-key

# Session - REQUIRED
SESSION_SECRET=<generate-with-crypto.randomBytes(32).toString('hex')>
CSRF_SECRET=<generate-with-crypto.randomBytes(32).toString('hex')>

# Twilio - Optional
TWILIO_ACCOUNT_SID=ACxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxx
TWILIO_PHONE_NUMBER=+1234567890

# Sentry - Recommended
SENTRY_DSN=https://xxx@sentry.io/xxx
SENTRY_ENVIRONMENT=production

# Node Environment
NODE_ENV=production

# Server Port
PORT=5000
```

---

## Feature-Specific Configuration

### ML Services

```bash
# ML Model Configuration (optional)
ML_PREDICTION_HORIZON=6          # Hours ahead to predict
ML_CONFIDENCE_THRESHOLD=0.7      # Minimum confidence for alerts
ML_CACHE_TTL=600                 # ML prediction cache time (seconds)
```

### Two-Factor Authentication

```bash
# 2FA Configuration (optional)
TOTP_WINDOW=1                    # Time windows to check (±30 seconds)
TOTP_PERIOD=30                   # Token validity period in seconds
BACKUP_CODE_COUNT=10             # Number of backup codes to generate
```

### Caching

```bash
# Cache Configuration (optional)
CACHE_PATIENT_TTL=300            # Patient data cache TTL (seconds)
CACHE_PREDICTION_TTL=600         # ML prediction cache TTL (seconds)
CACHE_DASHBOARD_TTL=60           # Dashboard cache TTL (seconds)
CACHE_MAX_SIZE=10000             # Max items in memory cache
```

### Rate Limiting

```bash
# Rate Limit Configuration (optional)
RATE_LIMIT_WINDOW=60             # Rate limit window (seconds)
RATE_LIMIT_MAX=100               # Max requests per window
```

---

## Docker Compose Configuration

### docker-compose.yml

```yaml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "5000:5000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=postgresql://postgres:password@db:5432/patient_deterioration
      - REDIS_URL=redis://redis:6379
      - SESSION_SECRET=${SESSION_SECRET}
      - OPENAI_API_KEY=${OPENAI_API_KEY}
    depends_on:
      - db
      - redis

  db:
    image: postgres:14-alpine
    environment:
      - POSTGRES_DB=patient_deterioration
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=password
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    command: redis-server --appendonly yes
    volumes:
      - redis_data:/data

volumes:
  postgres_data:
  redis_data:
```

---

## Kubernetes Configuration

### ConfigMap

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
data:
  NODE_ENV: "production"
  PORT: "5000"
  ML_PREDICTION_HORIZON: "6"
  CACHE_PATIENT_TTL: "300"
```

### Secret

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: app-secrets
type: Opaque
stringData:
  DATABASE_URL: "postgresql://..."
  REDIS_URL: "redis://..."
  SESSION_SECRET: "..."
  OPENAI_API_KEY: "..."
```

---

## Environment Variable Priority

1. **System Environment Variables** (highest priority)
2. **.env file** (loaded by application)
3. **Default Values** (hardcoded in application)

---

## Security Best Practices

### ✅ DO:
- Use different secrets for development and production
- Generate strong random strings for secrets (32+ characters)
- Store production secrets in secure vault (AWS Secrets Manager, Azure Key Vault)
- Rotate secrets regularly
- Use environment-specific .env files
- Add .env to .gitignore

### ❌ DON'T:
- Commit .env files to version control
- Use default/example secrets in production
- Share secrets in plain text
- Use same secrets across environments
- Hard-code secrets in application code

---

## Generating Secure Secrets

### Node.js

```javascript
// Generate SESSION_SECRET
const crypto = require('crypto');
console.log(crypto.randomBytes(32).toString('hex'));
```

### Command Line

```bash
# Linux/Mac
openssl rand -hex 32

# Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Python
python -c "import secrets; print(secrets.token_hex(32))"
```

---

## Verification Checklist

Use this checklist to verify your configuration:

```bash
# Check environment variables are loaded
npm run check-env

# Verify database connection
npm run db:status

# Test Redis connection
redis-cli ping

# Check OpenAI API key
curl https://api.openai.com/v1/models \
  -H "Authorization: Bearer $OPENAI_API_KEY"

# Verify application health
curl http://localhost:5000/api/health
```

---

## Example .env.example File

```bash
# Database Configuration
# DATABASE_URL=postgresql://user:password@localhost:5432/dbname

# Redis Caching (Optional - falls back to memory cache)
# REDIS_URL=redis://localhost:6379

# OpenAI Vision API (Optional - disables vision features if not set)
# OPENAI_API_KEY=sk-proj-your-key-here

# Session Security (REQUIRED in production)
SESSION_SECRET=change_this_in_production_use_crypto_randomBytes
CSRF_SECRET=change_this_in_production_use_crypto_randomBytes

# Twilio SMS/Voice (Optional)
# TWILIO_ACCOUNT_SID=ACxxxxxxxxx
# TWILIO_AUTH_TOKEN=xxxxxxxxx
# TWILIO_PHONE_NUMBER=+1234567890

# Sentry Error Tracking (Optional)
# SENTRY_DSN=https://xxx@sentry.io/xxx
# SENTRY_ENVIRONMENT=production

# Server Configuration
NODE_ENV=development
PORT=5000

# ML Configuration (Optional)
# ML_PREDICTION_HORIZON=6
# ML_CONFIDENCE_THRESHOLD=0.7

# Cache Configuration (Optional)
# CACHE_PATIENT_TTL=300
# CACHE_PREDICTION_TTL=600
# CACHE_DASHBOARD_TTL=60
```

---

## Troubleshooting

### Common Issues

**Problem:** "Redis connection failed"
**Solution:** 
- Verify Redis is running: `redis-cli ping`
- Check REDIS_URL format
- System automatically falls back to memory cache

**Problem:** "OpenAI API error"
**Solution:**
- Verify API key is valid
- Check API key has sufficient credits
- Vision features gracefully degrade without API

**Problem:** "Database connection error"
**Solution:**
- Verify DATABASE_URL format
- Check database is accessible
- System can run in demo mode without database

**Problem:** "Invalid session secret"
**Solution:**
- Ensure SESSION_SECRET is set
- Generate new secret with crypto.randomBytes
- Must be at least 16 characters

---

## Support

For additional configuration help:
- See `QUICK_START_GUIDE.md` for feature-specific setup
- See `IMPLEMENTATION_SUMMARY.md` for architecture details
- Check application logs for configuration errors
- Review API.md for endpoint documentation

---

**Last Updated:** 2024
**Compatible with:** Patient Deterioration Predictor v10.0