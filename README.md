# Patient Deterioration Prediction System

[![Build Status](https://github.com/your-org/patient-deterioration-system/actions/workflows/ci.yml/badge.svg)](https://github.com/your-org/patient-deterioration-system/actions)
[![Coverage](https://img.shields.io/badge/coverage-85%25-brightgreen)](./TESTING.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20+-green)](https://nodejs.org/)

An AI-powered clinical decision support system for real-time patient monitoring and early deterioration detection. Built for healthcare professionals to identify at-risk patients before critical events occur.

![Dashboard Preview](./docs/screenshots/dashboard.svg)

## Overview

The Patient Deterioration Prediction System provides healthcare teams with real-time insights into patient health status, enabling proactive intervention before clinical deterioration. The system combines vital sign monitoring, AI-powered risk assessment, and intelligent alerting to support clinical decision-making.

### Key Value Proposition

- **Early Warning**: Detect patient deterioration hours before traditional methods
- **AI-Powered Insights**: Leverage machine learning for risk stratification and clinical recommendations
- **Real-Time Monitoring**: WebSocket-based live updates for immediate situational awareness
- **Actionable Alerts**: Prioritized notifications with clinical context and suggested interventions


## Prerequisites

- **Node.js** 20.x or higher
- **npm** 10.x or higher
- **PostgreSQL** 14+ (optional - runs in demo mode without database)

## Installation

```bash
# Clone the repository
git clone https://github.com/your-org/patient-deterioration-system.git
cd patient-deterioration-system

# Install dependencies
npm install

# Copy environment template
cp .env.example .env
```

## Quick Start

### Demo Mode (No Database Required)

Start the application immediately with sample data:

```bash
# Start development server
npm run dev
```

The application will run at `http://localhost:5000` with realistic sample patient data.

### Production Mode (With Database)

```bash
# Configure your PostgreSQL connection in .env
# DATABASE_URL=postgresql://user:password@host:5432/database

# Push database schema
npm run db:push

# Build for production
npm run build

# Start production server
npm start
```


## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Build for production |
| `npm start` | Run production server |
| `npm run check` | TypeScript type checking |
| `npm run db:push` | Push database schema changes |
| `npm test` | Run unit and integration tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Run tests with coverage report |
| `npm run test:e2e` | Run Playwright E2E tests |
| `npm run test:e2e:ui` | Run E2E tests with interactive UI |
| `npm run capture-screenshots` | Capture screenshots for documentation |

## Technology Stack

### Frontend
- **React 18** - UI framework with hooks and concurrent features
- **TypeScript** - Type-safe development
- **Vite** - Fast build tool and dev server
- **TanStack Query** - Server state management
- **Tailwind CSS** - Utility-first styling
- **Radix UI** - Accessible component primitives
- **Recharts** - Data visualization
- **Framer Motion** - Animations

### Backend
- **Express.js** - Web framework
- **TypeScript** - Type-safe server code
- **WebSocket (ws)** - Real-time communication
- **Drizzle ORM** - Type-safe database queries
- **PostgreSQL** - Primary database (via Neon)
- **Passport.js** - Authentication
- **Winston** - Structured logging

### AI & ML
- **OpenAI API** - AI copilot for clinical insights

### Testing
- **Vitest** - Unit and integration testing
- **Playwright** - End-to-end testing
- **fast-check** - Property-based testing
- **Testing Library** - React component testing

### Security
- **Helmet** - HTTP security headers
- **express-rate-limit** - Rate limiting
- **CSRF protection** - Cross-site request forgery prevention
- **Sentry** - Error monitoring

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Client (React)                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │  Dashboard  │  │   Patient   │  │    Command Center       │ │
│  │    View     │  │   Detail    │  │    (Alert Management)   │ │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘ │
│                           │                                     │
│              ┌────────────┴────────────┐                       │
│              │    TanStack Query       │                       │
│              │   (State Management)    │                       │
│              └────────────┬────────────┘                       │
└───────────────────────────┼─────────────────────────────────────┘
                            │
              ┌─────────────┴─────────────┐
              │      HTTP / WebSocket     │
              └─────────────┬─────────────┘
                            │
┌───────────────────────────┼─────────────────────────────────────┐
│                      Server (Express)                           │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │   Routes    │  │  WebSocket  │  │     AI Copilot          │ │
│  │   (REST)    │  │   Handler   │  │    (OpenAI API)         │ │
│  └──────┬──────┘  └──────┬──────┘  └───────────┬─────────────┘ │
│         │                │                      │               │
│         └────────────────┼──────────────────────┘               │
│                          │                                      │
│              ┌───────────┴───────────┐                         │
│              │    Storage Layer      │                         │
│              │  (Drizzle ORM / Demo) │                         │
│              └───────────┬───────────┘                         │
└──────────────────────────┼──────────────────────────────────────┘
                           │
              ┌────────────┴────────────┐
              │     PostgreSQL          │
              │    (Neon Database)      │
              └─────────────────────────┘
```


## Features

### Patient Monitoring Dashboard
- Real-time vital signs display (heart rate, blood pressure, SpO2, temperature, respiratory rate)
- Risk level indicators with color-coded severity (Critical, High, Medium, Low)
- Patient search and filtering by ward, risk level, and status
- Grid and list view modes for flexible visualization

### AI-Powered Clinical Insights

![Patient Detail View](./docs/screenshots/patient-detail.svg)

- Automated risk assessment and trend analysis
- Clinical recommendations based on patient data
- Scenario simulation for treatment planning
- Natural language interaction with AI copilot

### Alert Management

![Alert Panel](./docs/screenshots/alert-panel.svg)

- Priority-based alert queue
- Alert acknowledgment and escalation workflows
- Real-time alert notifications via WebSocket
- Historical alert tracking and audit trail

### Command Center
- Ward-level summary statistics
- High-risk patient prioritization
- Team coordination tools
- Shift handoff support

### Security & Compliance
- Role-based access control
- Session management with secure cookies
- CSRF protection
- Rate limiting and security headers
- Audit logging for compliance

## Documentation

| Document | Description |
|----------|-------------|
| [API Reference](./API.md) | REST API endpoints and WebSocket events |
| [Security Guide](./SECURITY.md) | Security architecture and best practices |
| [Testing Guide](./TESTING.md) | Testing strategy and running tests |
| [Deployment Guide](./DEPLOYMENT.md) | Production deployment instructions |
| [Contributing](./CONTRIBUTING.md) | Contribution guidelines |

## Environment Configuration

Copy `.env.example` to `.env` and configure:

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | No* | PostgreSQL connection string |
| `SESSION_SECRET` | Production | Session encryption key |
| `CSRF_SECRET` | Production | CSRF token secret |
| `OPENAI_API_KEY` | No | Enable AI copilot features |
| `SENTRY_DSN` | No | Error monitoring |

*Without `DATABASE_URL`, the application runs in demo mode with sample data.

See [.env.example](./.env.example) for complete configuration options.

## Contributing

We welcome contributions! Please see our [Contributing Guide](./CONTRIBUTING.md) for details on:

- Code of conduct
- Development workflow
- Pull request process
- Coding standards

## License

This project is licensed under the MIT License - see the [LICENSE](./LICENSE) file for details.

---

Built with ❤️ for healthcare professionals
