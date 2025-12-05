/**
 * OpenAPI 3.0 Specification for Patient Deterioration Prediction System
 * This file defines the API documentation using OpenAPI/Swagger standard
 */

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Patient Deterioration Prediction System API",
    description: `
An AI-powered clinical decision support system for real-time patient monitoring and early deterioration detection.

## Features
- Real-time patient vital signs monitoring
- AI-powered risk assessment and clinical insights
- Alert management and escalation
- WebSocket-based live updates

## Authentication
This API uses session-based authentication with Passport.js. Login via \`POST /api/login\` to obtain a session cookie.

## Rate Limiting
- General endpoints: 100 requests per 15 minutes
- AI endpoints: 20 requests per hour

## CSRF Protection
State-changing requests (POST, PUT, DELETE, PATCH) require a valid CSRF token.
Obtain a token via \`GET /api/csrf-token\` and include it in the \`X-CSRF-Token\` header.
    `,
    version: "1.0.0",
    contact: {
      name: "API Support",
      email: "support@example.com",
    },
    license: {
      name: "MIT",
      url: "https://opensource.org/licenses/MIT",
    },
  },
  servers: [
    {
      url: "http://localhost:5000",
      description: "Development server",
    },
    {
      url: "https://api.example.com",
      description: "Production server",
    },
  ],
  tags: [
    {
      name: "Authentication",
      description: "User authentication and session management",
    },
    {
      name: "Patients",
      description: "Patient data and vital signs management",
    },
    {
      name: "Alerts",
      description: "Alert management and acknowledgment",
    },
    {
      name: "AI Copilot",
      description: "AI-powered clinical insights and simulations",
    },
    {
      name: "Clinical Data",
      description: "Medications, prescriptions, and clinical records",
    },
    {
      name: "System",
      description: "Health checks and system information",
    },
  ],
  paths: {
    "/api/health": {
      get: {
        tags: ["System"],
        summary: "Health check endpoint",
        description: "Returns the health status of the API and connected services",
        operationId: "getHealth",
        responses: {
          "200": {
            description: "System is healthy",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/HealthStatus",
                },
                example: {
                  status: "ok",
                  timestamp: "2025-12-02T13:30:00.000Z",
                  database: "connected",
                  version: "1.0.0",
                },
              },
            },
          },
        },
      },
    },
    "/api/csrf-token": {
      get: {
        tags: ["Authentication"],
        summary: "Get CSRF token",
        description: "Returns a CSRF token for use in state-changing requests",
        operationId: "getCsrfToken",
        responses: {
          "200": {
            description: "CSRF token retrieved successfully",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    csrfToken: {
                      type: "string",
                      description: "CSRF token to include in X-CSRF-Token header",
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/register": {
      post: {
        tags: ["Authentication"],
        summary: "Register a new user",
        description: "Creates a new user account",
        operationId: "registerUser",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/RegisterRequest",
              },
            },
          },
        },
        responses: {
          "201": {
            description: "User created successfully",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/User",
                },
              },
            },
          },
          "400": {
            description: "Invalid request data",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },
        },
      },
    },
    "/api/login": {
      post: {
        tags: ["Authentication"],
        summary: "Login user",
        description: "Authenticates a user and creates a session",
        operationId: "loginUser",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/LoginRequest",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Login successful",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/User",
                },
              },
            },
          },
          "401": {
            description: "Invalid credentials",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },
        },
      },
    },
    "/api/logout": {
      post: {
        tags: ["Authentication"],
        summary: "Logout user",
        description: "Ends the current user session",
        operationId: "logoutUser",
        security: [{ sessionAuth: [] }],
        responses: {
          "200": {
            description: "Logout successful",
          },
        },
      },
    },
    "/api/user": {
      get: {
        tags: ["Authentication"],
        summary: "Get current user",
        description: "Returns the currently authenticated user",
        operationId: "getCurrentUser",
        security: [{ sessionAuth: [] }],
        responses: {
          "200": {
            description: "User data retrieved",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/User",
                },
              },
            },
          },
          "401": {
            description: "Not authenticated",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },
        },
      },
    },
    "/api/patients": {
      get: {
        tags: ["Patients"],
        summary: "Get all patients",
        description:
          "Returns a list of all patients with their current vital signs and risk levels",
        operationId: "getPatients",
        responses: {
          "200": {
            description: "List of patients",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/Patient",
                  },
                },
              },
            },
          },
          "500": {
            description: "Server error",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },
        },
      },
      post: {
        tags: ["Patients"],
        summary: "Create a new patient",
        description: "Creates a new patient record",
        operationId: "createPatient",
        security: [{ sessionAuth: [] }, { csrfToken: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/CreatePatientRequest",
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Patient created successfully",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Patient",
                },
              },
            },
          },
          "400": {
            description: "Invalid request data",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },
        },
      },
    },
    "/api/patients/{id}": {
      get: {
        tags: ["Patients"],
        summary: "Get patient by ID",
        description: "Returns a single patient by their ID",
        operationId: "getPatientById",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "Patient ID",
            schema: {
              type: "string",
            },
          },
        ],
        responses: {
          "200": {
            description: "Patient data",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Patient",
                },
              },
            },
          },
          "404": {
            description: "Patient not found",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },
        },
      },
    },
    "/api/patients/{id}/insights": {
      get: {
        tags: ["AI Copilot"],
        summary: "Get AI insights for patient",
        description: "Generates AI-powered clinical insights for a specific patient",
        operationId: "getPatientInsights",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "Patient ID",
            schema: {
              type: "string",
            },
          },
        ],
        responses: {
          "200": {
            description: "AI insights generated",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/AIInsights",
                },
              },
            },
          },
          "404": {
            description: "Patient not found",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },
          "500": {
            description: "AI service unavailable",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/AIErrorResponse",
                },
              },
            },
          },
        },
      },
    },
    "/api/patients/{id}/simulate": {
      post: {
        tags: ["AI Copilot"],
        summary: "Simulate treatment scenario",
        description: "Simulates the effect of interventions on patient vital signs",
        operationId: "simulateScenario",
        security: [{ sessionAuth: [] }, { csrfToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "Patient ID",
            schema: {
              type: "string",
            },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/SimulationRequest",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Simulation result",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/SimulationResponse",
                },
              },
            },
          },
          "404": {
            description: "Patient not found",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },
        },
      },
    },
    "/api/patients/{id}/mark-normal": {
      post: {
        tags: ["Patients"],
        summary: "Mark patient as normal",
        description: "Resets patient risk level to low/normal status",
        operationId: "markPatientNormal",
        security: [{ sessionAuth: [] }, { csrfToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "Patient ID",
            schema: {
              type: "string",
            },
          },
        ],
        responses: {
          "200": {
            description: "Patient marked as normal",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Patient",
                },
              },
            },
          },
          "404": {
            description: "Patient not found",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },
        },
      },
    },
    "/api/alerts": {
      get: {
        tags: ["Alerts"],
        summary: "Get all alerts",
        description: "Returns a list of all alerts sorted by timestamp",
        operationId: "getAlerts",
        responses: {
          "200": {
            description: "List of alerts",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/Alert",
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/alerts/{id}/acknowledge": {
      post: {
        tags: ["Alerts"],
        summary: "Acknowledge an alert",
        description: "Marks an alert as acknowledged",
        operationId: "acknowledgeAlert",
        security: [{ sessionAuth: [] }, { csrfToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "Alert ID",
            schema: {
              type: "string",
            },
          },
        ],
        responses: {
          "200": {
            description: "Alert acknowledged",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Alert",
                },
              },
            },
          },
          "404": {
            description: "Alert not found",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
              },
            },
          },
        },
      },
    },
    "/api/summary": {
      get: {
        tags: ["System"],
        summary: "Get ward summary",
        description: "Returns summary statistics for all patients and alerts",
        operationId: "getWardSummary",
        responses: {
          "200": {
            description: "Ward summary",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/WardSummary",
                },
              },
            },
          },
        },
      },
    },
    "/api/patients/{id}/medications": {
      get: {
        tags: ["Clinical Data"],
        summary: "Get patient medications",
        description: "Returns all medications for a patient",
        operationId: "getPatientMedications",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "Patient ID",
            schema: {
              type: "string",
            },
          },
        ],
        responses: {
          "200": {
            description: "List of medications",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/Medication",
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/medications": {
      post: {
        tags: ["Clinical Data"],
        summary: "Add medication",
        description: "Adds a new medication for a patient",
        operationId: "addMedication",
        security: [{ sessionAuth: [] }, { csrfToken: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/CreateMedicationRequest",
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Medication added",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Medication",
                },
              },
            },
          },
        },
      },
    },
    "/api/patients/{id}/prescriptions": {
      get: {
        tags: ["Clinical Data"],
        summary: "Get patient prescriptions",
        description: "Returns all prescriptions for a patient",
        operationId: "getPatientPrescriptions",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "Patient ID",
            schema: {
              type: "string",
            },
          },
        ],
        responses: {
          "200": {
            description: "List of prescriptions",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/Prescription",
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/devices": {
      get: {
        tags: ["System"],
        summary: "Get all devices",
        description: "Returns a list of all IoT monitoring devices",
        operationId: "getDevices",
        responses: {
          "200": {
            description: "List of devices",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/Device",
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      HealthStatus: {
        type: "object",
        properties: {
          status: {
            type: "string",
            enum: ["ok", "degraded", "down"],
          },
          timestamp: {
            type: "string",
            format: "date-time",
          },
          database: {
            type: "string",
            enum: ["connected", "disconnected", "in-memory"],
          },
          version: {
            type: "string",
          },
        },
        required: ["status", "timestamp", "version"],
      },
      User: {
        type: "object",
        properties: {
          id: {
            type: "integer",
          },
          username: {
            type: "string",
          },
          name: {
            type: "string",
          },
          role: {
            type: "string",
            enum: ["admin", "doctor", "nurse"],
          },
          department: {
            type: "string",
            nullable: true,
          },
          specialization: {
            type: "string",
            nullable: true,
          },
          onDuty: {
            type: "boolean",
          },
        },
        required: ["id", "username", "name", "role"],
      },
      RegisterRequest: {
        type: "object",
        properties: {
          username: {
            type: "string",
            minLength: 3,
            maxLength: 30,
          },
          password: {
            type: "string",
            minLength: 8,
          },
          name: {
            type: "string",
          },
          role: {
            type: "string",
            enum: ["admin", "doctor", "nurse"],
            default: "nurse",
          },
        },
        required: ["username", "password", "name"],
      },
      LoginRequest: {
        type: "object",
        properties: {
          username: {
            type: "string",
          },
          password: {
            type: "string",
          },
        },
        required: ["username", "password"],
      },
      VitalSigns: {
        type: "object",
        properties: {
          heartRate: {
            type: "number",
            description: "Heart rate in beats per minute",
            minimum: 20,
            maximum: 250,
          },
          bloodPressureSystolic: {
            type: "number",
            description: "Systolic blood pressure in mmHg",
            minimum: 50,
            maximum: 250,
          },
          bloodPressureDiastolic: {
            type: "number",
            description: "Diastolic blood pressure in mmHg",
            minimum: 30,
            maximum: 150,
          },
          oxygenSaturation: {
            type: "number",
            description: "Oxygen saturation percentage",
            minimum: 50,
            maximum: 100,
          },
          temperature: {
            type: "number",
            description: "Body temperature in Celsius",
            minimum: 30,
            maximum: 45,
          },
          respiratoryRate: {
            type: "number",
            description: "Respiratory rate per minute",
            minimum: 4,
            maximum: 60,
          },
          timestamp: {
            type: "string",
            format: "date-time",
          },
        },
        required: [
          "heartRate",
          "bloodPressureSystolic",
          "bloodPressureDiastolic",
          "oxygenSaturation",
          "temperature",
          "respiratoryRate",
          "timestamp",
        ],
      },
      Patient: {
        type: "object",
        properties: {
          id: {
            type: "string",
            format: "uuid",
          },
          name: {
            type: "string",
          },
          age: {
            type: "integer",
            minimum: 0,
            maximum: 150,
          },
          gender: {
            type: "string",
            enum: ["male", "female", "other"],
          },
          roomNumber: {
            type: "string",
          },
          ward: {
            type: "string",
            enum: [
              "ICU",
              "Emergency",
              "Cardiology",
              "Neurology",
              "General",
              "Pediatrics",
              "Oncology",
            ],
          },
          admissionDate: {
            type: "string",
            format: "date-time",
          },
          diagnosis: {
            type: "string",
          },
          riskLevel: {
            type: "string",
            enum: ["low", "medium", "high", "critical"],
          },
          riskScore: {
            type: "integer",
            minimum: 0,
            maximum: 100,
          },
          currentVitals: {
            $ref: "#/components/schemas/VitalSigns",
          },
          vitalsHistory: {
            type: "array",
            items: {
              $ref: "#/components/schemas/VitalSigns",
            },
          },
        },
        required: [
          "id",
          "name",
          "age",
          "gender",
          "roomNumber",
          "ward",
          "admissionDate",
          "diagnosis",
          "riskLevel",
          "riskScore",
          "currentVitals",
        ],
      },
      CreatePatientRequest: {
        type: "object",
        properties: {
          name: {
            type: "string",
          },
          age: {
            type: "integer",
            minimum: 0,
            maximum: 150,
          },
          gender: {
            type: "string",
            enum: ["male", "female", "other"],
          },
          roomNumber: {
            type: "string",
          },
          ward: {
            type: "string",
          },
          diagnosis: {
            type: "string",
          },
        },
        required: ["name", "age", "gender", "roomNumber", "ward", "diagnosis"],
      },
      Alert: {
        type: "object",
        properties: {
          id: {
            type: "string",
            format: "uuid",
          },
          patientId: {
            type: "string",
            format: "uuid",
          },
          patientName: {
            type: "string",
          },
          roomNumber: {
            type: "string",
          },
          type: {
            type: "string",
          },
          message: {
            type: "string",
          },
          severity: {
            type: "string",
            enum: ["info", "warning", "critical"],
          },
          triggeredVitals: {
            type: "array",
            items: {
              type: "string",
            },
          },
          timestamp: {
            type: "string",
            format: "date-time",
          },
          status: {
            type: "string",
            enum: ["active", "acknowledged", "resolved"],
          },
        },
        required: [
          "id",
          "patientId",
          "patientName",
          "roomNumber",
          "type",
          "message",
          "severity",
          "triggeredVitals",
          "timestamp",
          "status",
        ],
      },
      WardSummary: {
        type: "object",
        properties: {
          totalPatients: {
            type: "integer",
          },
          lowRisk: {
            type: "integer",
          },
          mediumRisk: {
            type: "integer",
          },
          highRisk: {
            type: "integer",
          },
          criticalRisk: {
            type: "integer",
          },
          activeAlerts: {
            type: "integer",
          },
        },
        required: [
          "totalPatients",
          "lowRisk",
          "mediumRisk",
          "highRisk",
          "criticalRisk",
          "activeAlerts",
        ],
      },
      AIInsights: {
        type: "object",
        properties: {
          summary: {
            type: "string",
            description: "Clinical summary of patient status",
          },
          riskExplanation: {
            type: "string",
            description: "Explanation of risk level",
          },
          predictedTimeline: {
            type: "string",
            description: "Predicted timeline for deterioration or improvement",
          },
          recommendations: {
            type: "array",
            items: {
              type: "string",
            },
            description: "Clinical recommendations",
          },
          confidence: {
            type: "number",
            minimum: 0,
            maximum: 1,
            description: "AI confidence score",
          },
          criticalFindings: {
            type: "array",
            items: {
              type: "string",
            },
            description: "Critical findings requiring immediate attention",
          },
          trendAnalysis: {
            type: "string",
            description: "Analysis of vital sign trends",
          },
        },
        required: [
          "summary",
          "riskExplanation",
          "predictedTimeline",
          "recommendations",
          "confidence",
          "criticalFindings",
          "trendAnalysis",
        ],
      },
      AIErrorResponse: {
        type: "object",
        properties: {
          error: {
            type: "string",
          },
          message: {
            type: "string",
          },
          fallback: {
            type: "string",
            description: "Fallback message when AI is unavailable",
          },
        },
        required: ["error", "message"],
      },
      SimulationRequest: {
        type: "object",
        properties: {
          oxygenFlow: {
            type: "number",
            description: "Oxygen flow rate in L/min",
            minimum: 0,
            maximum: 15,
          },
          fluidBolus: {
            type: "boolean",
            description: "Whether to administer fluid bolus",
          },
          medication: {
            type: "string",
            description: "Medication to administer",
            enum: ["antipyretic", "vasopressor", "bronchodilator", "none"],
          },
        },
      },
      SimulationResponse: {
        type: "object",
        properties: {
          projectedVitals: {
            $ref: "#/components/schemas/VitalSigns",
          },
          explanation: {
            type: "string",
            description: "Medical explanation of projected changes",
          },
          riskChange: {
            type: "string",
            description: "Description of how risk level changes",
          },
        },
        required: ["projectedVitals", "explanation", "riskChange"],
      },
      Medication: {
        type: "object",
        properties: {
          id: {
            type: "string",
          },
          patientId: {
            type: "string",
          },
          name: {
            type: "string",
          },
          dosage: {
            type: "string",
          },
          frequency: {
            type: "string",
          },
          startDate: {
            type: "string",
            format: "date-time",
          },
          endDate: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
          active: {
            type: "boolean",
          },
        },
        required: ["id", "patientId", "name", "dosage", "frequency", "startDate", "active"],
      },
      CreateMedicationRequest: {
        type: "object",
        properties: {
          patientId: {
            type: "string",
          },
          name: {
            type: "string",
          },
          dosage: {
            type: "string",
          },
          frequency: {
            type: "string",
          },
          startDate: {
            type: "string",
            format: "date-time",
          },
          endDate: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
        },
        required: ["patientId", "name", "dosage", "frequency", "startDate"],
      },
      Prescription: {
        type: "object",
        properties: {
          id: {
            type: "string",
          },
          patientId: {
            type: "string",
          },
          doctorName: {
            type: "string",
          },
          medicationDetails: {
            type: "string",
          },
          instructions: {
            type: "string",
          },
          date: {
            type: "string",
            format: "date-time",
          },
          status: {
            type: "string",
            enum: ["pending", "acknowledged", "administered", "completed"],
          },
          priority: {
            type: "string",
            enum: ["low", "normal", "high", "urgent"],
          },
        },
        required: [
          "id",
          "patientId",
          "doctorName",
          "medicationDetails",
          "instructions",
          "date",
          "status",
          "priority",
        ],
      },
      Device: {
        type: "object",
        properties: {
          id: {
            type: "string",
          },
          name: {
            type: "string",
          },
          type: {
            type: "string",
            enum: ["monitor", "pump", "ventilator", "other"],
          },
          status: {
            type: "string",
            enum: ["online", "offline", "maintenance", "error"],
          },
          batteryLevel: {
            type: "integer",
            minimum: 0,
            maximum: 100,
          },
          patientId: {
            type: "string",
            nullable: true,
            description: "ID of the patient this device is assigned to",
          },
          lastHeartbeat: {
            type: "string",
            format: "date-time",
            nullable: true,
            description: "Last heartbeat timestamp from the device",
          },
        },
        required: ["id", "name", "type", "status"],
      },
      Error: {
        type: "object",
        properties: {
          error: {
            type: "string",
            description: "Human-readable error message",
          },
          message: {
            type: "string",
            description: "Technical error details",
          },
          code: {
            type: "string",
            description: "Error code for programmatic handling",
          },
        },
        required: ["error"],
      },
    },
    securitySchemes: {
      sessionAuth: {
        type: "apiKey",
        in: "cookie",
        name: "connect.sid",
        description: "Session cookie obtained after login",
      },
      csrfToken: {
        type: "apiKey",
        in: "header",
        name: "X-CSRF-Token",
        description: "CSRF token obtained from /api/csrf-token",
      },
    },
  },
  security: [
    {
      sessionAuth: [],
    },
  ],
};

export default openApiSpec;
