# API Documentation - Patient Deterioration Prediction System

## Base URL

```
http://localhost:5000/api
```

## Authentication

The API uses session-based authentication with Passport.js.

### Register a New User

```http
POST /api/register
Content-Type: application/json

{
  "username": "doctor1",
  "password": "securePassword123",
  "name": "Dr. John Smith",
  "role": "doctor"
}
```

**Response:** `201 Created`
```json
{
  "id": 1,
  "username": "doctor1",
  "name": "Dr. John Smith",
  "role": "doctor"
}
```

### Login

```http
POST /api/login
Content-Type: application/json

{
  "username": "doctor1",
  "password": "securePassword123"
}
```

**Response:** `200 OK`
```json
{
  "id": 1,
  "username": "doctor1",
  "name": "Dr. John Smith",
  "role": "doctor"
}
```

### Logout

```http
POST /api/logout
```

**Response:** `200 OK`

### Get Current User

```http
GET /api/user
```

**Response:** `200 OK`
```json
{
  "id": 1,
  "username": "doctor1",
  "name": "Dr. John Smith",
  "role": "doctor"
}
```

**Unauthorized:** `401 Unauthorized`

---

## Health Check

### Get System Health

```http
GET /api/health
```

**Response:** `200 OK`
```json
{
  "status": "ok",
  "timestamp": "2025-12-02T13:30:00.000Z",
  "database": "connected",
  "version": "1.0.0"
}
```

---

## Patients

### Get All Patients

```http
GET /api/patients
```

**Response:** `200 OK`
```json
[
  {
    "id": "uuid-1",
    "name": "John Smith",
    "age": 65,
    "gender": "male",
    "roomNumber": "301",
    "ward": "ICU",
    "admissionDate": "2025-11-25T10:00:00.000Z",
    "diagnosis": "Acute Pneumonia",
    "riskLevel": "high",
    "riskScore": 72,
    "currentVitals": {
      "heartRate": 110,
      "bloodPressureSystolic": 145,
      "bloodPressureDiastolic": 92,
      "oxygenSaturation": 91,
      "temperature": 38.2,
      "respiratoryRate": 24,
      "timestamp": "2025-12-02T13:30:00.000Z"
    },
    "vitalsHistory": [...]
  }
]
```

**Error:** `500 Internal Server Error`
```json
{
  "error": "Failed to fetch patients",
  "message": "Database connection failed"
}
```

### Get Patient by ID

```http
GET /api/patients/:id
```

**Response:** `200 OK`
```json
{
  "id": "uuid-1",
  "name": "John Smith",
  "age": 65,
  ...
}
```

**Not Found:** `404 Not Found`
```json
{
  "error": "Patient not found"
}
```

**Validation Error:** `400 Bad Request`
```json
{
  "error": "Patient ID is required"
}
```

### Get Patient AI Insights

```http
GET /api/patients/:id/insights
```

**Response:** `200 OK`
```json
{
  "summary": "Patient shows elevated vital signs consistent with sepsis.",
  "riskExplanation": "Multiple abnormal vitals indicate potential deterioration.",
  "predictedTimeline": "Reassess within 2-4 hours",
  "recommendations": [
    "Increase monitoring frequency",
    "Review antibiotic coverage",
    "Consider ICU consultation"
  ],
  "confidence": 0.85,
  "criticalFindings": ["Low oxygen saturation"],
  "trendAnalysis": "Oxygen saturation declining. Temperature rising."
}
```

**Fallback (AI Unavailable):**
```json
{
  "error": "Failed to generate AI insights",
  "message": "OpenAI API timeout",
  "fallback": "AI service temporarily unavailable. Using fallback analysis."
}
```

### Simulate Treatment Scenario

```http
POST /api/patients/:id/simulate
Content-Type: application/json

{
  "oxygenFlow": 6,
  "fluidBolus": true,
  "medication": "antipyretic"
}
```

**Response:** `200 OK`
```json
{
  "projectedVitals": {
    "heartRate": 95,
    "bloodPressureSystolic": 135,
    "bloodPressureDiastolic": 85,
    "oxygenSaturation": 96,
    "temperature": 37.5,
    "respiratoryRate": 18,
    "timestamp": "2025-12-02T14:00:00.000Z"
  },
  "explanation": "SpO2 expected to improve from 91% to 96%. Blood pressure expected to stabilize at 135/85 mmHg. Temperature expected to decrease to 37.5°C",
  "riskChange": "Risk level may decrease with successful intervention"
}
```

---

## Alerts

### Get All Alerts

```http
GET /api/alerts
```

**Response:** `200 OK`
```json
[
  {
    "id": "alert-uuid-1",
    "patientId": "uuid-1",
    "patientName": "John Smith",
    "roomNumber": "301",
    "type": "Risk Elevated",
    "message": "Elevated risk detected. Multiple vital signs outside normal range.",
    "severity": "warning",
    "triggeredVitals": ["Heart Rate", "SpO2"],
    "timestamp": "2025-12-02T13:30:00.000Z",
    "status": "active"
  }
]
```

### Acknowledge Alert

```http
POST /api/alerts/:id/acknowledge
```

**Response:** `200 OK`
```json
{
  "id": "alert-uuid-1",
  "status": "acknowledged",
  ...
}
```

**Not Found:** `404 Not Found`
```json
{
  "error": "Alert not found"
}
```

---

## Ward Summary

### Get Ward Summary Statistics

```http
GET /api/summary
```

**Response:** `200 OK`
```json
{
  "totalPatients": 12,
  "lowRisk": 5,
  "mediumRisk": 3,
  "highRisk": 3,
  "criticalRisk": 1,
  "activeAlerts": 4
}
```

---

## WebSocket API

### Connection

```javascript
const ws = new WebSocket('ws://localhost:5000/ws');
```

### Message Types

#### Patient Update
```json
{
  "type": "patient_update",
  "data": {
    "id": "uuid-1",
    "name": "John Smith",
    "currentVitals": {...},
    "riskLevel": "high",
    "riskScore": 75
  }
}
```

#### New Alert
```json
{
  "type": "alert",
  "data": {
    "id": "alert-uuid-2",
    "patientId": "uuid-1",
    "type": "Critical Deterioration",
    "severity": "critical",
    ...
  }
}
```

#### Alert Acknowledged
```json
{
  "type": "alert_update",
  "data": {
    "id": "alert-uuid-1",
    "status": "acknowledged",
    ...
  }
}
```

---

## Error Responses

All endpoints follow a consistent error format:

```json
{
  "error": "Human-readable error message",
  "message": "Technical error details"
}
```

### HTTP Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request (validation error)
- `401` - Unauthorized
- `404` - Not Found
- `500` - Internal Server Error

---

## Rate Limiting

Currently no rate limiting is implemented. Consider adding rate limiting in production environments.

## CORS

CORS is not configured by default. Configure based on your deployment needs.

## Data Models

### RiskLevel
```typescript
type RiskLevel = "low" | "medium" | "high" | "critical"
```

### VitalSigns
```typescript
interface VitalSigns {
  heartRate: number;
  bloodPressureSystolic: number;
  bloodPressureDiastolic: number;
  oxygenSaturation: number;
  temperature: number;
  respiratoryRate: number;
  timestamp: string;
}
```

### AlertStatus
```typescript
type AlertStatus = "active" | "acknowledged" | "resolved"
```
