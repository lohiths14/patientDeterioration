# Patient Deterioration Prediction System - Design Guidelines

## Design Approach: Carbon Design System
**Rationale**: Carbon Design (IBM) is purpose-built for data-heavy, enterprise applications requiring precision, clarity, and reliability - perfect for healthcare monitoring systems where lives depend on clear, immediate information comprehension.

## Typography System

**Primary Font**: IBM Plex Sans (via Google Fonts)
- **Page Headers**: text-4xl font-semibold (Patient lists, Dashboard titles)
- **Section Headers**: text-2xl font-medium (Ward names, Time periods)
- **Card Headers**: text-lg font-semibold (Patient names, Vital sign labels)
- **Body Text**: text-base font-normal (Patient details, Status descriptions)
- **Data Values**: text-3xl font-bold (Vital sign readings - highly scannable)
- **Metadata**: text-sm font-normal (Timestamps, Units, Secondary info)
- **Alerts**: text-sm font-semibold uppercase (Alert messages, Risk levels)

**Monospace Font**: IBM Plex Mono for numerical data display and timestamps

## Layout System

**Spacing Primitives**: Use Tailwind units of 2, 4, 6, and 8
- Component padding: p-4 to p-6
- Section spacing: gap-6 to gap-8
- Card margins: m-4
- Grid gaps: gap-4 for vital cards, gap-6 for patient cards

**Grid Structure**:
- Multi-patient view: 2-3 column grid on desktop (grid-cols-1 md:grid-cols-2 xl:grid-cols-3)
- Vital signs display: 2x3 grid for six core vitals
- Container max-width: max-w-screen-2xl for clinical workstations

## Core Components

### 1. Patient Monitoring Cards
- Compact card design with patient name, room number, and admission time
- Six vital sign mini-cards arranged in 2x3 grid
- Each vital displays: icon, label, current value (large), unit, and trend indicator (↑↓→)
- Risk level badge prominently placed (top-right corner)
- "View Details" action button at bottom

### 2. Alert System Panel
- Fixed sidebar or top banner for active alerts
- Scrollable list showing patients requiring attention
- Each alert entry: patient name, risk level, triggered vital(s), timestamp
- Dismissible alerts with action buttons ("Acknowledge", "View Patient")

### 3. Navigation Header
- Application logo and name (left)
- Ward/Department selector dropdown
- Filter controls (risk level, ward, time range)
- User profile and notifications (right)
- Breadcrumb navigation for detail views

### 4. Vital Signs Display Components
**Individual Vital Card**:
- Icon representing vital type (heart, lungs, thermometer, etc.)
- Large numerical value with unit
- Small trend graph (sparkline) showing last 6-12 hours
- Normal range indicator bar
- Timestamp of last reading

### 5. Patient Detail View
**Two-column layout**:
- Left: Patient information card (name, age, admission details, medical history summary)
- Right: Full vital signs history with line charts

**Chart Components**:
- Multi-line graphs for vital trends over 24h/48h/7d
- Threshold lines indicating normal ranges
- Zoom/pan controls for detailed analysis
- Time range selector buttons

### 6. Risk Prediction Dashboard
- Overall ward status summary (counts by risk level)
- Bar chart showing risk distribution
- List of high-risk patients with predicted deterioration timeline
- AI confidence score display (0-100%)

### 7. Data Tables
- Sortable columns for patient list views
- Fixed header on scroll
- Row actions (View, Alert History, Notes)
- Pagination for large datasets
- Dense row spacing for information efficiency

## Interaction Patterns

**Real-time Updates**:
- Subtle pulse animation on values when updated
- Toast notifications for new high-risk alerts (non-blocking, auto-dismiss)
- Badge counters for unread alerts

**Navigation**:
- Click patient card → Navigate to detail view
- Click vital sign → Expand trend graph modal
- Breadcrumb back navigation

**Filtering**:
- Multi-select dropdowns for wards/departments
- Toggle buttons for risk levels (Low/Medium/High)
- Date range picker for historical data

## Accessibility Requirements

- WCAG 2.1 AA compliance minimum
- High contrast ratios throughout (critical for clinical environments)
- Keyboard navigation for all interactive elements (Tab, Enter, Escape)
- Screen reader labels for all vital signs and alerts
- Focus indicators visible and distinct
- Alert sounds option (toggleable) for critical notifications

## Icon Library

**Use**: Heroicons (via CDN)
- heart (Heart Rate)
- beaker (Blood Pressure)
- device-tablet (Oxygen Saturation)
- fire (Temperature)
- arrow-trending-up (Respiratory Rate)
- exclamation-triangle (Alerts)
- user-circle (Patient)
- bell (Notifications)
- chart-bar (Analytics)

## Images

**No large hero images** - this is a utility-focused dashboard application where every pixel serves a functional purpose. The interface should launch directly into the monitoring view.

**Profile/Avatar Images**: Small circular patient avatars (optional, can use initials if photo unavailable)

## Layout Specifications

**Dashboard Homepage**:
- Top: Alert banner (if active alerts exist) - sticky positioning
- Header navigation (h-16)
- Main content: Grid of patient monitoring cards
- Right sidebar (optional): Quick stats and recent activity feed

**Patient Detail Page**:
- Header: Patient identification bar with back button
- Content: Two-column split (patient info 30% / charts 70%)
- Bottom: Action buttons (Add Note, Request Consultation, Mark Reviewed)

**Vertical Rhythm**: Consistent py-6 spacing between major sections, py-4 within cards

## Animation Guidelines

**Minimal animations only**:
- Smooth transitions for page navigation (200ms ease)
- Pulse effect on newly updated vital values (subtle, 1-second duration)
- Loading skeletons for data fetching
- NO decorative animations - this is life-critical software

## Responsive Behavior

- Desktop-first optimization (primary use on workstations)
- Tablet: Stack to 2-column grid, maintain vital card layout
- Mobile: Single column, collapsible vital sections with expand/collapse
- Touch targets minimum 44x44px for tablet use