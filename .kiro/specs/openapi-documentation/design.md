# Design Document: OpenAPI Documentation

## Overview

This design adds OpenAPI 3.0 specification and Swagger UI to the Patient Deterioration Prediction System. The implementation creates a machine-readable API specification file, integrates Swagger UI for interactive documentation, and adds validation to ensure documentation stays synchronized with the codebase. The existing API.md file serves as reference for the initial specification content.

## Architecture

```mermaid
graph TB
    subgraph "Documentation Layer"
        A[openapi.yaml]
        B[Swagger UI]
        C[Schema Definitions]
    end
    
    subgraph "Server"
        D[Express App]
        E[API Routes]
        F[swagger-ui-express]
    end
    
    subgraph "Validation"
        G[Schema Validator]
        H[Route Sync Checker]
        I[Response Validator]
    end
    
    A --> B
    A --> C
    D --> F --> B
    E --> H
    A --> H
    A --> G --> I
    E --> I
```

## Components and Interfaces

### File Structure

```
server/
├── openapi/
│   ├── openapi.yaml          # Main OpenAPI specification
│   ├── schemas/
│   │   ├── patient.yaml      # Patient schema
│   │   ├── vitals.yaml       # Vital signs schema
│   │   ├── alert.yaml        # Alert schema
│   │   └── common.yaml       # Shared schemas
│   └── paths/
│       ├── patients.yaml     # Patient endpoints
│       ├── alerts.yaml       # Alert endpoints
│       └── auth.yaml         # Authentication endpoints
├── middleware/
│   └── openapi-validator.ts  # Request/response validation
└── docs.ts                   # Swagger UI setup
```

### OpenAPI Specification Structure

```yaml
# server/openapi/openapi.yaml
openapi: 3.0.3
info:
  title: Patient Deterioration Prediction API
  version: 1.0.0
  description: AI-Powered Clinical Decision Support System API
  
servers:
  - url: /api
    description: API server

components:
  securitySchemes:
    sessionAuth:
      type: apiKey
      in: cookie
      name: connect.sid
      
  schemas:
    Patient:
      $ref: './schemas/patient.yaml#/Patient'
    VitalSigns:
      $ref: './schemas/vitals.yaml#/VitalSigns'
    Alert:
      $ref: './schemas/alert.yaml#/Alert'
    Error:
      $ref: './schemas/common.yaml#/Error'

paths:
  /patients:
    $ref: './paths/patients.yaml#/patients'
  /alerts:
    $ref: './paths/alerts.yaml#/alerts'
```

### Swagger UI Setup Interface

```typescript
// server/docs.ts
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';

interface SwaggerConfig {
  specPath: string;
  uiPath: string;
  options: {
    explorer: boolean;
    customCss?: string;
    customSiteTitle?: string;
  };
}

function setupSwaggerUI(app: Express, config: SwaggerConfig): void;
```

### Validation Middleware Interface

```typescript
// server/middleware/openapi-validator.ts
interface ValidationOptions {
  validateRequests: boolean;
  validateResponses: boolean;
  validateSecurity: boolean;
}

function createOpenAPIValidator(specPath: string, options: ValidationOptions): RequestHandler;
```

## Data Models

### Patient Schema

```yaml
# server/openapi/schemas/patient.yaml
Patient:
  type: object
  required:
    - id
    - name
    - age
    - roomNumber
    - ward
    - riskLevel
  properties:
    id:
      type: string
      format: uuid
      description: Unique patient identifier
    name:
      type: string
      description: Patient full name
    age:
      type: integer
      minimum: 0
      maximum: 150
    gender:
      type: string
      enum: [male, female, other]
    roomNumber:
      type: string
    ward:
      type: string
    admissionDate:
      type: string
      format: date-time
    diagnosis:
      type: string
    riskLevel:
      $ref: '#/RiskLevel'
    riskScore:
      type: integer
      minimum: 0
      maximum: 100
    currentVitals:
      $ref: './vitals.yaml#/VitalSigns'

RiskLevel:
  type: string
  enum: [low, medium, high, critical]
```

### Vital Signs Schema

```yaml
# server/openapi/schemas/vitals.yaml
VitalSigns:
  type: object
  required:
    - heartRate
    - bloodPressureSystolic
    - bloodPressureDiastolic
    - oxygenSaturation
    - temperature
    - respiratoryRate
    - timestamp
  properties:
    heartRate:
      type: integer
      description: Heart rate in beats per minute
      minimum: 0
      maximum: 300
      x-unit: bpm
      x-normalRange: [60, 100]
    bloodPressureSystolic:
      type: integer
      description: Systolic blood pressure
      minimum: 0
      maximum: 300
      x-unit: mmHg
      x-normalRange: [90, 120]
    bloodPressureDiastolic:
      type: integer
      description: Diastolic blood pressure
      minimum: 0
      maximum: 200
      x-unit: mmHg
      x-normalRange: [60, 80]
    oxygenSaturation:
      type: integer
      description: Blood oxygen saturation percentage
      minimum: 0
      maximum: 100
      x-unit: '%'
      x-normalRange: [95, 100]
    temperature:
      type: number
      format: float
      description: Body temperature in Celsius
      minimum: 30
      maximum: 45
      x-unit: '°C'
      x-normalRange: [36.1, 37.2]
    respiratoryRate:
      type: integer
      description: Breaths per minute
      minimum: 0
      maximum: 60
      x-unit: breaths/min
      x-normalRange: [12, 20]
    timestamp:
      type: string
      format: date-time
```

### WebSocket Message Schemas

```yaml
# server/openapi/schemas/websocket.yaml
WebSocketMessage:
  oneOf:
    - $ref: '#/PatientUpdateMessage'
    - $ref: '#/AlertMessage'
    - $ref: '#/AlertUpdateMessage'
  discriminator:
    propertyName: type

PatientUpdateMessage:
  type: object
  required: [type, data]
  properties:
    type:
      type: string
      const: patient_update
    data:
      $ref: './patient.yaml#/Patient'

AlertMessage:
  type: object
  required: [type, data]
  properties:
    type:
      type: string
      const: alert
    data:
      $ref: './alert.yaml#/Alert'
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Route coverage completeness
*For any* route defined in server/routes.ts, there SHALL be a corresponding path definition in the OpenAPI specification.
**Validates: Requirements 1.1**

### Property 2: Endpoint documentation completeness
*For any* endpoint in the OpenAPI specification, it SHALL include request parameters, request body schema (if applicable), and response schemas for all status codes.
**Validates: Requirements 1.2**

### Property 3: Error response documentation
*For any* endpoint in the OpenAPI specification, it SHALL document error responses for status codes 400, 401, 404, and 500 where applicable.
**Validates: Requirements 1.4**

### Property 4: Swagger UI endpoint display
*For any* endpoint in the OpenAPI specification, it SHALL be visible and properly grouped in the Swagger UI interface.
**Validates: Requirements 2.2**

### Property 5: Schema field completeness
*For any* field in the TypeScript data models (shared/schema.ts), there SHALL be a corresponding field in the OpenAPI schema with matching type.
**Validates: Requirements 3.1**

### Property 6: Required field marking
*For any* request body schema, required fields SHALL be explicitly marked in the OpenAPI specification.
**Validates: Requirements 3.4**

### Property 7: Response schema validation
*For any* API response, the response body SHALL validate against the documented OpenAPI schema.
**Validates: Requirements 5.2**

## Error Handling

### Validation Errors
- Invalid request bodies return 400 with detailed validation errors
- Missing required fields listed in error response
- Type mismatches reported with expected vs actual types

### Documentation Sync Errors
- Build fails if routes don't match spec
- CI check validates spec completeness
- Warning logged for undocumented endpoints

## Testing Strategy

### Unit Testing
- Test schema validation logic
- Test route-to-spec comparison
- Test YAML parsing and merging

### Property-Based Testing
- Generate random valid/invalid request bodies
- Verify validation accepts/rejects appropriately
- Generate random responses and validate against schemas

**Property-Based Testing Library:** fast-check

**Test Annotation Format:** Each property-based test MUST include:
```typescript
// **Feature: openapi-documentation, Property {number}: {property_text}**
```

### Integration Testing
- Test Swagger UI renders correctly
- Test "Try it out" functionality works
- Test authentication flow in Swagger UI

### Validation Testing Pattern
```typescript
// Test that API responses match OpenAPI schemas
test('GET /api/patients response matches schema', async () => {
  const response = await request(app).get('/api/patients');
  const validation = validateResponse(response.body, 'Patient', 'array');
  expect(validation.valid).toBe(true);
});
```
