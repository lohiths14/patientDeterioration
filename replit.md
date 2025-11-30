# Patient Deterioration Prediction System

## Overview

An AI-powered real-time patient monitoring application with advanced clinical decision support. The system tracks vital signs, predicts deterioration risk using OpenAI analytics, and displays patient data across multiple wards with intelligent alerts. Built for healthcare providers with enterprise features including AI-powered copilot insights, command center heatmap visualization, what-if scenario simulation, and interactive demo mode.

## Recent Features (Hackathon Build)

**AI Care Copilot** - Natural language clinical insights powered by OpenAI:
- Patient condition explanations in plain clinical language
- Risk deterioration timeline predictions
- Specific intervention recommendations
- Integrated into patient detail pages

**Command Center** - Ward-level monitoring dashboard:
- Risk-based patient heatmap visualization
- Risk trajectory sparklines for each patient
- Cohort analytics (stats by risk level)
- Real-time update capabilities

**Scenario Simulator** - What-if treatment planning:
- Test different oxygen flow interventions
- Simulate fluid bolus administration
- Adjust medication parameters
- View projected vital sign changes
- Helps clinicians plan treatments before deployment

**Demo Mode** - Interactive presentation walkthrough:
- Step-by-step feature tour
- Play/pause/skip controls
- Progress tracking
- Presentation-ready with visual highlights

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework & Build Tools**
- React 18 with TypeScript for type-safe component development
- Vite as the build tool and development server for fast HMR and optimized production builds
- Wouter for lightweight client-side routing (Dashboard, Patient Detail, Command Center views)

**UI Component System**
- shadcn/ui component library based on Radix UI primitives
- Tailwind CSS for utility-first styling with custom design tokens following Carbon Design System principles
- IBM Plex Sans and IBM Plex Mono fonts for professional healthcare interface typography
- Custom color system supporting both light and dark themes with HSL color variables

**State Management & Data Fetching**
- TanStack Query (React Query) for server state management with 5-second polling intervals
- Local React state for UI interactions (search, filters, view modes)
- Optimistic updates for alert acknowledgment with automatic cache invalidation

**Key Components**
- Dashboard: Multi-patient view with vital signs, risk levels, alert management
- Patient Detail: Individual patient profiles with AI Copilot insights
- Command Center: Ward-level heatmap and cohort analytics
- Scenario Simulator: What-if treatment planning interface
- Alert System: Color-coded severity (green/yellow/orange/red) with acknowledgment
- Demo Mode: Interactive feature walkthrough for presentations

### Backend Architecture

**Server Framework**
- Express.js HTTP server with TypeScript
- Custom logging middleware tracking request duration and API responses
- Static file serving for production builds

**API Design**
- RESTful endpoints for patients, alerts, ward summaries, and AI copilot
- GET `/api/patients` - List all patients with current vitals and risk levels
- GET `/api/patients/:id` - Individual patient details with vital history
- GET `/api/alerts` - Active and acknowledged alerts
- POST `/api/alerts/:id/acknowledge` - Acknowledge specific alerts
- POST `/api/copilot` - AI-powered clinical insights via OpenAI
- Real-time data updates through client-side polling (5-second intervals)

**Data Layer**
- In-memory storage implementation (`IStorage` interface) for development/demo
- Mock data generation with risk-level-based vital sign randomization
- Vital sign validation against configurable normal ranges
- Historical vital tracking for trend analysis and charting

**AI Integration**
- OpenAI API integration for clinical copilot
- Dynamic context generation from patient vitals and alerts
- Natural language processing for medical recommendations

### External Dependencies

**AI & Analytics**
- OpenAI API client for clinical decision support
- Chat completions model for natural language insights

**UI Component Libraries**
- Radix UI primitives (18+ components) for accessible base components
- Recharts for vital signs trend visualization
- Lucide React for consistent healthcare iconography
- embla-carousel-react for UI components

**Form & Validation**
- React Hook Form with Hookform Resolvers
- Zod for runtime type validation
- drizzle-zod for automatic schema generation

**Utility Libraries**
- date-fns for timestamp formatting
- class-variance-authority and clsx for conditional styling
- nanoid for unique ID generation

**Database & Connection**
- @neondatabase/serverless for PostgreSQL connectivity
- drizzle-orm for type-safe database queries
- connect-pg-simple for session storage

**Development Tools**
- @replit/vite-plugin-runtime-error-modal for error overlays
- @replit/vite-plugin-cartographer and dev-banner for Replit features
- TypeScript with strict mode enabled

## Environment Configuration

**Secrets Required**
- `OPENAI_API_KEY` - OpenAI API key for copilot features

**Features & Capabilities**
- Real-time patient monitoring with 5-second refresh
- Color-coded risk assessment (Low/Medium/High/Critical)
- AI-powered clinical insights and recommendations
- Ward-level visualization and analytics
- What-if scenario simulation for treatment planning
- Interactive demo mode for presentations
- Dark mode support
- Responsive design for various screen sizes
