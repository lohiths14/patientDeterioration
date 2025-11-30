import { z } from "zod";

// Vital sign types
export const vitalSignTypes = ["heartRate", "bloodPressure", "oxygenSaturation", "temperature", "respiratoryRate"] as const;
export type VitalSignType = typeof vitalSignTypes[number];

// Risk levels for patient deterioration
export const riskLevels = ["low", "medium", "high", "critical"] as const;
export type RiskLevel = typeof riskLevels[number];

// Alert status
export const alertStatuses = ["active", "acknowledged", "resolved"] as const;
export type AlertStatus = typeof alertStatuses[number];

// Single vital sign reading
export const vitalReadingSchema = z.object({
  type: z.enum(vitalSignTypes),
  value: z.number(),
  unit: z.string(),
  timestamp: z.string(),
  isAbnormal: z.boolean().optional(),
});

export type VitalReading = z.infer<typeof vitalReadingSchema>;

// Blood pressure has two values
export const bloodPressureReadingSchema = z.object({
  systolic: z.number(),
  diastolic: z.number(),
  timestamp: z.string(),
  isAbnormal: z.boolean().optional(),
});

export type BloodPressureReading = z.infer<typeof bloodPressureReadingSchema>;

// Complete vital signs snapshot
export const vitalSignsSchema = z.object({
  heartRate: z.number(),
  bloodPressureSystolic: z.number(),
  bloodPressureDiastolic: z.number(),
  oxygenSaturation: z.number(),
  temperature: z.number(),
  respiratoryRate: z.number(),
  timestamp: z.string(),
});

export type VitalSigns = z.infer<typeof vitalSignsSchema>;

// Patient schema
export const patientSchema = z.object({
  id: z.string(),
  name: z.string(),
  age: z.number(),
  gender: z.enum(["male", "female", "other"]),
  roomNumber: z.string(),
  ward: z.string(),
  admissionDate: z.string(),
  diagnosis: z.string(),
  riskLevel: z.enum(riskLevels),
  riskScore: z.number().min(0).max(100),
  currentVitals: vitalSignsSchema,
  vitalsHistory: z.array(vitalSignsSchema).optional(),
});

export type Patient = z.infer<typeof patientSchema>;

// Insert patient schema (for creating new patients)
export const insertPatientSchema = patientSchema.omit({ id: true, currentVitals: true, vitalsHistory: true, riskLevel: true, riskScore: true });
export type InsertPatient = z.infer<typeof insertPatientSchema>;

// Alert schema
export const alertSchema = z.object({
  id: z.string(),
  patientId: z.string(),
  patientName: z.string(),
  roomNumber: z.string(),
  type: z.string(),
  message: z.string(),
  severity: z.enum(["warning", "critical"]),
  triggeredVitals: z.array(z.string()),
  timestamp: z.string(),
  status: z.enum(alertStatuses),
});

export type Alert = z.infer<typeof alertSchema>;

// AI Prediction response
export const predictionResponseSchema = z.object({
  riskLevel: z.enum(riskLevels),
  riskScore: z.number().min(0).max(100),
  confidence: z.number().min(0).max(1),
  factors: z.array(z.string()),
  recommendation: z.string(),
});

export type PredictionResponse = z.infer<typeof predictionResponseSchema>;

// Ward summary for dashboard
export const wardSummarySchema = z.object({
  totalPatients: z.number(),
  lowRisk: z.number(),
  mediumRisk: z.number(),
  highRisk: z.number(),
  criticalRisk: z.number(),
  activeAlerts: z.number(),
});

export type WardSummary = z.infer<typeof wardSummarySchema>;

// Normal ranges for vital signs
export const vitalRanges = {
  heartRate: { min: 60, max: 100, unit: "bpm", label: "Heart Rate" },
  bloodPressureSystolic: { min: 90, max: 140, unit: "mmHg", label: "Systolic BP" },
  bloodPressureDiastolic: { min: 60, max: 90, unit: "mmHg", label: "Diastolic BP" },
  oxygenSaturation: { min: 95, max: 100, unit: "%", label: "SpO2" },
  temperature: { min: 36.1, max: 37.2, unit: "°C", label: "Temperature" },
  respiratoryRate: { min: 12, max: 20, unit: "/min", label: "Resp Rate" },
} as const;
