import { type Patient, type Alert, type VitalSigns, type RiskLevel, type User } from "@shared/schema";
import { randomUUID } from "crypto";
import { vi } from "vitest";
import type { Express } from "express";
import supertest from "supertest";

/**
 * Test Utilities for Backend Testing
 * Provides mock data factories, WebSocket mocking, and authenticated request utilities
 */

// ============================================================================
// Mock Data Factories
// ============================================================================

/**
 * Creates a mock patient with default or overridden values
 */
export function createMockPatient(overrides?: Partial<Patient>): Patient {
  const id = overrides?.id || randomUUID();
  const riskLevel = overrides?.riskLevel || "low";
  const vitals = overrides?.currentVitals || createMockVitalSigns({ riskLevel: riskLevel as RiskLevel });

  return {
    id,
    name: "Test Patient",
    age: 65,
    gender: "male",
    roomNumber: "101",
    ward: "General Ward A",
    admissionDate: new Date().toISOString(),
    diagnosis: "Test Diagnosis",
    riskLevel,
    riskScore: riskLevel === "critical" ? 85 : riskLevel === "high" ? 60 : riskLevel === "medium" ? 35 : 15,
    currentVitals: vitals,
    vitalsHistory: overrides?.vitalsHistory || [vitals],
    ...overrides,
  };
}

/**
 * Creates a mock alert with default or overridden values
 */
export function createMockAlert(overrides?: Partial<Alert>): Alert {
  return {
    id: randomUUID(),
    patientId: randomUUID(),
    patientName: "Test Patient",
    roomNumber: "101",
    type: "Risk Elevated",
    message: "Test alert message",
    severity: "warning",
    triggeredVitals: ["Heart Rate"],
    timestamp: new Date().toISOString(),
    status: "active",
    ...overrides,
  };
}

/**
 * Creates mock vital signs with default or overridden values
 * Can generate vitals appropriate for different risk levels
 */
export function createMockVitalSigns(overrides?: Partial<VitalSigns> & { riskLevel?: RiskLevel }): VitalSigns {
  const riskLevel = overrides?.riskLevel || "low";

  let baseVitals: VitalSigns;

  switch (riskLevel) {
    case "critical":
      baseVitals = {
        heartRate: 130,
        bloodPressureSystolic: 80,
        bloodPressureDiastolic: 50,
        oxygenSaturation: 86,
        temperature: 39.0,
        respiratoryRate: 30,
        timestamp: new Date().toISOString(),
      };
      break;
    case "high":
      baseVitals = {
        heartRate: 110,
        bloodPressureSystolic: 150,
        bloodPressureDiastolic: 95,
        oxygenSaturation: 92,
        temperature: 38.0,
        respiratoryRate: 24,
        timestamp: new Date().toISOString(),
      };
      break;
    case "medium":
      baseVitals = {
        heartRate: 105,
        bloodPressureSystolic: 145,
        bloodPressureDiastolic: 92,
        oxygenSaturation: 94,
        temperature: 37.5,
        respiratoryRate: 22,
        timestamp: new Date().toISOString(),
      };
      break;
    default: // low
      baseVitals = {
        heartRate: 75,
        bloodPressureSystolic: 120,
        bloodPressureDiastolic: 80,
        oxygenSaturation: 98,
        temperature: 37.0,
        respiratoryRate: 16,
        timestamp: new Date().toISOString(),
      };
  }

  return {
    ...baseVitals,
    ...overrides,
    timestamp: overrides?.timestamp || baseVitals.timestamp,
  };
}

/**
 * Creates a mock user with default or overridden values
 */
export function createMockUser(overrides?: Partial<User>): User {
  return {
    id: 1,
    username: "testuser",
    password: "hashedpassword",
    role: "nurse",
    name: "Test User",
    ...overrides,
  };
}

/**
 * Generates multiple mock patients
 */
export function generateMockPatients(count: number, riskDistribution?: RiskLevel[]): Patient[] {
  const patients: Patient[] = [];

  for (let i = 0; i < count; i++) {
    const riskLevel = riskDistribution?.[i] || "low";
    patients.push(createMockPatient({
      id: `patient-${i + 1}`,
      name: `Patient ${i + 1}`,
      roomNumber: `${100 + i}`,
      riskLevel,
    }));
  }

  return patients;
}

/**
 * Generates multiple mock alerts
 */
export function generateMockAlerts(count: number): Alert[] {
  const alerts: Alert[] = [];

  for (let i = 0; i < count; i++) {
    alerts.push(createMockAlert({
      id: `alert-${i + 1}`,
      patientId: `patient-${i + 1}`,
      patientName: `Patient ${i + 1}`,
    }));
  }

  return alerts;
}

// ============================================================================
// WebSocket Mocking Utilities
// ============================================================================

export interface MockWebSocket {
  send: ReturnType<typeof vi.fn>;
  close: ReturnType<typeof vi.fn>;
  on: ReturnType<typeof vi.fn>;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
  readyState: number;
  OPEN: number;
  CLOSED: number;
  CONNECTING: number;
  CLOSING: number;
}

/**
 * Creates a mock WebSocket instance for testing
 */
export function createMockWebSocket(): MockWebSocket {
  return {
    send: vi.fn(),
    close: vi.fn(),
    on: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    readyState: 1, // OPEN
    OPEN: 1,
    CLOSED: 3,
    CONNECTING: 0,
    CLOSING: 2,
  };
}

/**
 * Simulates a WebSocket message being received
 */
export function simulateWebSocketMessage(ws: MockWebSocket, data: any): void {
  const messageHandler = ws.on.mock.calls.find(call => call[0] === "message")?.[1];
  if (messageHandler) {
    messageHandler(JSON.stringify(data));
  }
}

/**
 * Simulates a WebSocket connection event
 */
export function simulateWebSocketConnection(ws: MockWebSocket): void {
  const connectionHandler = ws.on.mock.calls.find(call => call[0] === "open")?.[1];
  if (connectionHandler) {
    connectionHandler();
  }
}

/**
 * Simulates a WebSocket close event
 */
export function simulateWebSocketClose(ws: MockWebSocket): void {
  ws.readyState = ws.CLOSED;
  const closeHandler = ws.on.mock.calls.find(call => call[0] === "close")?.[1];
  if (closeHandler) {
    closeHandler();
  }
}

// ============================================================================
// API Testing Utilities
// ============================================================================

/**
 * Creates an authenticated supertest request agent
 * This simulates a logged-in user making requests
 */
export function createAuthenticatedRequest(app: Express, user?: User): supertest.SuperTest<supertest.Test> {
  const agent = supertest.agent(app);

  // Store user in session if provided
  if (user) {
    // Note: In actual tests, you may need to set up session middleware
    // and authenticate through the login endpoint first
    agent.set("Cookie", [`connect.sid=test-session-${user.id}`]);
  }

  return agent as unknown as supertest.SuperTest<supertest.Test>;
}

/**
 * Helper to make authenticated API requests
 */
export async function makeAuthenticatedRequest(
  app: Express,
  method: "get" | "post" | "put" | "delete",
  path: string,
  body?: any,
  user?: User
): Promise<supertest.Response> {
  const agent = createAuthenticatedRequest(app, user);

  let request = agent[method](path);

  if (body) {
    request = request.send(body);
  }

  return request;
}

// ============================================================================
// Mock Service Utilities
// ============================================================================

/**
 * Mocks the AI service (OpenAI) responses
 */
export function mockAIService(response: any): void {
  vi.mock("openai", () => ({
    default: vi.fn().mockImplementation(() => ({
      chat: {
        completions: {
          create: vi.fn().mockResolvedValue({
            choices: [
              {
                message: {
                  content: JSON.stringify(response),
                },
              },
            ],
          }),
        },
      },
    })),
  }));
}

/**
 * Mocks the storage layer for isolated testing
 */
export function createMockStorage() {
  const mockPatients = new Map<string, Patient>();
  const mockAlerts = new Map<string, Alert>();

  return {
    getPatients: vi.fn().mockResolvedValue(Array.from(mockPatients.values())),
    getPatient: vi.fn().mockImplementation((id: string) =>
      Promise.resolve(mockPatients.get(id))
    ),
    getAlerts: vi.fn().mockResolvedValue(Array.from(mockAlerts.values())),
    getWardSummary: vi.fn().mockResolvedValue({
      totalPatients: mockPatients.size,
      lowRisk: 0,
      mediumRisk: 0,
      highRisk: 0,
      criticalRisk: 0,
      activeAlerts: mockAlerts.size,
    }),
    acknowledgeAlert: vi.fn().mockImplementation((id: string) => {
      const alert = mockAlerts.get(id);
      if (alert) {
        alert.status = "acknowledged";
        mockAlerts.set(id, alert);
      }
      return Promise.resolve(alert);
    }),
    updatePatientVitals: vi.fn().mockImplementation((id: string, vitals: VitalSigns) => {
      const patient = mockPatients.get(id);
      if (patient) {
        patient.currentVitals = vitals;
        mockPatients.set(id, patient);
      }
      return Promise.resolve(patient);
    }),
    // Helper methods for test setup
    _addPatient: (patient: Patient) => mockPatients.set(patient.id, patient),
    _addAlert: (alert: Alert) => mockAlerts.set(alert.id, alert),
    _clear: () => {
      mockPatients.clear();
      mockAlerts.clear();
    },
  };
}

// ============================================================================
// Database Testing Utilities
// ============================================================================

/**
 * Seeds the test database with mock data
 */
export async function seedTestDatabase(storage: any, patients: Patient[], alerts: Alert[]): Promise<void> {
  for (const patient of patients) {
    await storage._addPatient?.(patient);
  }

  for (const alert of alerts) {
    await storage._addAlert?.(alert);
  }
}

/**
 * Clears all test data from the database
 */
export async function clearTestDatabase(storage: any): Promise<void> {
  await storage._clear?.();
}

// ============================================================================
// Assertion Helpers
// ============================================================================

/**
 * Asserts that a patient object has all required fields
 */
export function assertValidPatient(patient: any): asserts patient is Patient {
  if (!patient) throw new Error("Patient is null or undefined");
  if (typeof patient.id !== "string") throw new Error("Patient id must be a string");
  if (typeof patient.name !== "string") throw new Error("Patient name must be a string");
  if (typeof patient.age !== "number") throw new Error("Patient age must be a number");
  if (!patient.currentVitals) throw new Error("Patient must have currentVitals");
}

/**
 * Asserts that an alert object has all required fields
 */
export function assertValidAlert(alert: any): asserts alert is Alert {
  if (!alert) throw new Error("Alert is null or undefined");
  if (typeof alert.id !== "string") throw new Error("Alert id must be a string");
  if (typeof alert.patientId !== "string") throw new Error("Alert patientId must be a string");
  if (typeof alert.message !== "string") throw new Error("Alert message must be a string");
  if (!["active", "acknowledged", "resolved"].includes(alert.status)) {
    throw new Error("Alert status must be active, acknowledged, or resolved");
  }
}

/**
 * Asserts that vital signs are within valid ranges
 */
export function assertValidVitalSigns(vitals: any): asserts vitals is VitalSigns {
  if (!vitals) throw new Error("Vital signs are null or undefined");
  if (typeof vitals.heartRate !== "number" || vitals.heartRate < 0) {
    throw new Error("Heart rate must be a positive number");
  }
  if (typeof vitals.oxygenSaturation !== "number" || vitals.oxygenSaturation < 0 || vitals.oxygenSaturation > 100) {
    throw new Error("Oxygen saturation must be between 0 and 100");
  }
  if (typeof vitals.temperature !== "number" || vitals.temperature < 30 || vitals.temperature > 45) {
    throw new Error("Temperature must be between 30 and 45");
  }
}
