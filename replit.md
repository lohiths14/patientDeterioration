# Patient Deterioration Prediction System

## Overview

A real-time patient monitoring application that tracks vital signs and predicts deterioration risk using AI-powered analytics. The system displays patient data across multiple wards, generates alerts for abnormal vital signs, and provides detailed patient histories with trend analysis. Built for healthcare providers to enable early intervention and improve patient outcomes.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework & Build Tools**
- React 18 with TypeScript for type-safe component development
- Vite as the build tool and development server for fast HMR and optimized production builds
- Wouter for lightweight client-side routing (Dashboard and Patient Detail views)

**UI Component System**
- shadcn/ui component library based on Radix UI primitives, configured with "new-york" style
- Tailwind CSS for utility-first styling with custom design tokens following Carbon Design System principles
- IBM Plex Sans and IBM Plex Mono fonts for professional healthcare interface typography
- Custom color system supporting both light and dark themes with HSL color variables

**State Management & Data Fetching**
- TanStack Query (React Query) for server state management with 5-second polling intervals
- Local React state for UI interactions (search, filters, view modes)
- Optimistic updates for alert acknowledgment with automatic cache invalidation

**Design System Principles**
- Carbon Design System approach optimized for data-heavy enterprise healthcare applications
- Hierarchical typography scale (4xl headers → sm metadata) for clear information hierarchy
- Spacing system using Tailwind's 2/4/6/8 unit scale for consistent layouts
- Responsive grid layouts (1-3 columns) adapting to clinical workstation sizes

### Backend Architecture

**Server Framework**
- Express.js HTTP server with TypeScript
- Custom logging middleware tracking request duration and API responses
- Static file serving for production builds

**API Design**
- RESTful endpoints for patients, alerts, and ward summaries
- GET `/api/patients` - List all patients with current vitals and risk levels
- GET `/api/patients/:id` - Individual patient details with vital history
- GET `/api/alerts` - Active and acknowledged alerts
- POST `/api/alerts/:id/acknowledge` - Acknowledge specific alerts
- Real-time data updates through client-side polling (5-second intervals)

**Data Layer**
- In-memory storage implementation (`IStorage` interface) for development/demo
- Mock data generation with risk-level-based vital sign randomization
- Vital sign validation against configurable normal ranges
- Historical vital tracking for trend analysis and charting

**Build System**
- esbuild for server bundling with selective dependency bundling (allowlist for critical dependencies)
- Separate client and server build processes orchestrated through custom build script
- Production mode uses bundled CommonJS output

### Database Schema (Prepared for PostgreSQL)

**Drizzle ORM Configuration**
- Drizzle Kit configured for PostgreSQL dialect
- Schema defined in `shared/schema.ts` for type sharing between client and server
- Migration output directory: `./migrations`
- Connection via `DATABASE_URL` environment variable

**Core Data Models**
- **Patient**: Demographics, admission info, current vitals, risk level, vital history
- **VitalSigns**: Heart rate, BP (systolic/diastolic), SpO2, temperature, respiratory rate with timestamps
- **Alert**: Patient reference, triggered vitals, risk level, status (active/acknowledged/resolved), timestamps
- **WardSummary**: Aggregated statistics (total patients, risk level breakdowns, active alerts)

**Vital Ranges Schema**
- Configurable normal ranges for each vital sign type
- Abnormality detection by comparing current values against thresholds
- Used for risk assessment and alert generation

### External Dependencies

**UI Component Libraries**
- Radix UI primitives (18+ components) for accessible, unstyled base components
- Recharts for vital signs trend visualization and historical data charting
- Lucide React for consistent iconography (medical icons, status indicators, UI controls)
- embla-carousel-react for potential carousel implementations

**Form & Validation**
- React Hook Form with Hookform Resolvers for form state management
- Zod for runtime type validation and schema definitions
- drizzle-zod for automatic Zod schema generation from database models

**Utility Libraries**
- date-fns for timestamp formatting and relative time displays
- class-variance-authority and clsx for conditional CSS class composition
- nanoid for unique ID generation

**Database & Connection**
- @neondatabase/serverless for PostgreSQL connectivity (serverless-optimized)
- drizzle-orm for type-safe database queries and migrations
- connect-pg-simple for potential session storage (configured but not actively used)

**Development Tools**
- @replit/vite-plugin-runtime-error-modal for error overlays in development
- @replit/vite-plugin-cartographer and dev-banner for Replit-specific development features
- TypeScript with strict mode enabled for comprehensive type checking

**Design Tokens**
- Custom CSS variables for theming (background, foreground, borders, semantic colors)
- Elevation system using box shadows (shadow-xs, shadow-sm, shadow-md)
- Hover and active states with elevation classes for interactive feedback