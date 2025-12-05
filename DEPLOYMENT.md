# Deployment Guide - Patient Deterioration Prediction System

## Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+ (optional, uses in-memory storage if not configured)
- OpenAI API key (required for AI features)

## Environment Setup

### 1. Clone and Install

```bash
cd PatientDeteriorationPredictor
npm install
```

### 2. Configure Environment Variables

Create a `.env` file based on `.env.example`:

```bash
cp .env.example .env
```

Edit `.env` and configure:

```env
# Required
OPENAI_API_KEY=sk-your-openai-api-key-here

# Optional (uses in-memory storage if not set)
DATABASE_URL=postgresql://user:password@host:port/database

# Optional (generates random secret if not set)
SESSION_SECRET=your-super-secret-key-here

# Optional (defaults to 5000)
PORT=5000
```

### 3. Database Setup (Optional)

If using PostgreSQL:

#### Option A: Push Schema to Database

```bash
npm run db:push
```

This will create the necessary tables in your PostgreSQL database.

#### Option B: Manual Migration

The schema includes:
- `users` table for authentication
- `patients` table for patient data
- `alerts` table for clinical alerts

See `shared/schema.ts` for full schema definition.

## Running the Application

### Development Mode

```bash
npm run dev
```

The application will start on `http://localhost:5000` (or your configured PORT).

### Production Build

```bash
npm run build
npm start
```

## Features

### With Database (DATABASE_URL set)
- ✅ Persistent data storage
- ✅ User authentication with sessions
- ✅ PostgreSQL-backed session store
- ✅ Data survives server restarts

### Without Database (In-Memory Mode)
- ✅ Full application functionality
- ✅ Memory-based session storage
- ❌ Data resets on server restart
- ℹ️ Perfect for demos and development

## Health Check

After deployment, verify the application is running:

```bash
curl http://localhost:5000/api/health
```

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2025-12-02T13:30:00.000Z",
  "database": "connected",
  "version": "1.0.0"
}
```

## WebSocket Connection

The application uses WebSockets for real-time updates:
- WebSocket endpoint: `ws://localhost:5000/ws`
- Automatically reconnects on disconnect
- Broadcasts patient updates, alerts, and acknowledgments

## Deployment Platforms

### Replit

1. Import the repository
2. Add secrets in the Secrets tab:
   - `OPENAI_API_KEY`
   - `DATABASE_URL` (if using PostgreSQL)
3. Click "Run"

### Railway

1. Connect your GitHub repository
2. Add environment variables:
   - `OPENAI_API_KEY`
   - `DATABASE_URL` (Railway can provision PostgreSQL automatically)
3. Deploy

### Render

1. Create a new Web Service
2. Connect your repository
3. Set environment variables
4. Build command: `npm run build`
5. Start command: `npm start`

### Docker (Coming Soon)

A Dockerfile will be provided for containerized deployments.

## Troubleshooting

### "OpenAI API Error"
- Verify `OPENAI_API_KEY` is set correctly
- Check your OpenAI account has credits
- The app will use fallback insights if AI fails

### "Database Connection Error"
- Verify `DATABASE_URL` format is correct
- Ensure PostgreSQL is running and accessible
- Try removing `DATABASE_URL` to use in-memory mode

### WebSocket Connection Issues
- Ensure the server port is accessible
- Check firewall settings
- Verify reverse proxy (if any) supports WebSockets

### Session Issues
- Set a unique `SESSION_SECRET` in production
- If using in-memory storage, sessions reset on restart
- For persistent sessions, configure `DATABASE_URL`

## Security Considerations

- Change `SESSION_SECRET` in production
- Use HTTPS in production (WebSocket will use WSS)
- Restrict database access to application only
- Rotate API keys regularly
- Enable CORS only for trusted origins

## Monitoring

Check application logs for:
- WebSocket connections/disconnections
- Database query errors
- OpenAI API failures (automatically falls back)
- Session creation/destruction

## Support

For issues or questions:
- Check the logs for error messages
- Verify environment variables are set correctly
- Ensure all dependencies are installed
- Test the health endpoint
