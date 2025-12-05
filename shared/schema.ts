import {
  pgTable,
  text,
  serial,
  integer,
  boolean,
  timestamp,
  jsonb,
  doublePrecision,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Vital sign types
export const vitalSignTypes = [
  "heartRate",
  "bloodPressure",
  "oxygenSaturation",
  "temperature",
  "respiratoryRate",
] as const;
export type VitalSignType = (typeof vitalSignTypes)[number];

// Risk levels
export const riskLevels = ["low", "medium", "high", "critical"] as const;
export const riskLevelSchema = z.enum(riskLevels);
export type RiskLevel = z.infer<typeof riskLevelSchema>;

// Alert status
export const alertStatuses = ["active", "acknowledged", "resolved"] as const;
export type AlertStatus = (typeof alertStatuses)[number];

// Normal ranges for vital signs (default values, can be updated via settings)
export let vitalRanges = {
  heartRate: { min: 60, max: 100, unit: "bpm", label: "Heart Rate" },
  bloodPressureSystolic: { min: 90, max: 140, unit: "mmHg", label: "Systolic BP" },
  bloodPressureDiastolic: { min: 60, max: 90, unit: "mmHg", label: "Diastolic BP" },
  oxygenSaturation: { min: 95, max: 100, unit: "%", label: "SpO2" },
  temperature: { min: 36.1, max: 37.2, unit: "°C", label: "Temperature" },
  respiratoryRate: { min: 12, max: 20, unit: "/min", label: "Resp Rate" },
};

// Function to get current vital ranges
export function getVitalRanges() {
  return vitalRanges;
}

// Function to update vital ranges
export function updateVitalRanges(newRanges: {
  heartRate?: { min: number; max: number };
  bloodPressureSystolic?: { min: number; max: number };
  bloodPressureDiastolic?: { min: number; max: number };
  oxygenSaturation?: { min: number; max: number };
  temperature?: { min: number; max: number };
  respiratoryRate?: { min: number; max: number };
}) {
  if (newRanges.heartRate) {
    vitalRanges.heartRate.min = newRanges.heartRate.min;
    vitalRanges.heartRate.max = newRanges.heartRate.max;
  }
  if (newRanges.bloodPressureSystolic) {
    vitalRanges.bloodPressureSystolic.min = newRanges.bloodPressureSystolic.min;
    vitalRanges.bloodPressureSystolic.max = newRanges.bloodPressureSystolic.max;
  }
  if (newRanges.bloodPressureDiastolic) {
    vitalRanges.bloodPressureDiastolic.min = newRanges.bloodPressureDiastolic.min;
    vitalRanges.bloodPressureDiastolic.max = newRanges.bloodPressureDiastolic.max;
  }
  if (newRanges.oxygenSaturation) {
    vitalRanges.oxygenSaturation.min = newRanges.oxygenSaturation.min;
    vitalRanges.oxygenSaturation.max = newRanges.oxygenSaturation.max;
  }
  if (newRanges.temperature) {
    vitalRanges.temperature.min = newRanges.temperature.min;
    vitalRanges.temperature.max = newRanges.temperature.max;
  }
  if (newRanges.respiratoryRate) {
    vitalRanges.respiratoryRate.min = newRanges.respiratoryRate.min;
    vitalRanges.respiratoryRate.max = newRanges.respiratoryRate.max;
  }
  return vitalRanges;
}

// Vital Signs Schema (for JSON columns and Zod)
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

// Users Table
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  role: text("role").notNull().default("nurse"), // 'doctor', 'nurse', 'admin'
  name: text("name").notNull(),
  department: text("department"),
  specialization: text("specialization"),
  onDuty: boolean("on_duty").default(true),
  // Two-Factor Authentication fields
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  twoFactorSecret: text("two_factor_secret"),
  twoFactorBackupCodes: jsonb("two_factor_backup_codes").$type<string[]>(),
  twoFactorBackupCodesUsed: jsonb("two_factor_backup_codes_used").$type<string[]>().default([]),
  twoFactorVerifiedAt: timestamp("two_factor_verified_at"),
  twoFactorSetupAt: timestamp("two_factor_setup_at"),
});

export const insertUserSchema = createInsertSchema(users);
export type User = z.infer<typeof insertUserSchema>;
export type InsertUser = z.infer<typeof insertUserSchema>;

// Patients Table
export const patients = pgTable("patients", {
  id: text("id").primaryKey(), // Using UUID strings
  name: text("name").notNull(),
  age: integer("age").notNull(),
  gender: text("gender").notNull(),
  roomNumber: text("room_number").notNull(),
  ward: text("ward").notNull(),
  admissionDate: text("admission_date").notNull(),
  diagnosis: text("diagnosis").notNull(),
  riskLevel: text("risk_level").$type<RiskLevel>().notNull(),
  riskScore: integer("risk_score").notNull(),
  currentVitals: jsonb("current_vitals").$type<VitalSigns>().notNull(),
  vitalsHistory: jsonb("vitals_history").$type<VitalSigns[]>().default([]),
});

export const insertPatientSchema = createInsertSchema(patients);
export type InsertPatient = z.infer<typeof insertPatientSchema>;
export type Patient = z.infer<typeof insertPatientSchema>;

// Alerts Table
export const alerts = pgTable("alerts", {
  id: text("id").primaryKey(),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id),
  patientName: text("patient_name").notNull(),
  roomNumber: text("room_number").notNull(),
  type: text("type").notNull(),
  message: text("message").notNull(),
  severity: text("severity").notNull(), // warning, critical
  triggeredVitals: jsonb("triggered_vitals").$type<string[]>().notNull(),
  timestamp: text("timestamp").notNull(),
  status: text("status").$type<AlertStatus>().notNull(),
});

export const insertAlertSchema = createInsertSchema(alerts);
export type Alert = z.infer<typeof insertAlertSchema>;

// Ward Summary Schema (not a table, just for API)
export const wardSummarySchema = z.object({
  totalPatients: z.number(),
  lowRisk: z.number(),
  mediumRisk: z.number(),
  highRisk: z.number(),
  criticalRisk: z.number(),
  activeAlerts: z.number(),
});

export type WardSummary = z.infer<typeof wardSummarySchema>;

// AI Prediction response
export const predictionResponseSchema = z.object({
  riskLevel: z.enum(riskLevels),
  riskScore: z.number().min(0).max(100),
  confidence: z.number().min(0).max(1),
  factors: z.array(z.string()),
  recommendation: z.string(),
});

export type PredictionResponse = z.infer<typeof predictionResponseSchema>;

// Notification channels
export const notificationChannels = ["web_push", "email", "sms", "in_app"] as const;
export type NotificationChannel = (typeof notificationChannels)[number];

// Notification statuses
export const notificationStatuses = ["pending", "sent", "delivered", "failed", "queued"] as const;
export type NotificationStatus = (typeof notificationStatuses)[number];

// Notification Preferences Table
export const notificationPreferences = pgTable("notification_preferences", {
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  lowPriorityChannels: jsonb("low_priority_channels")
    .$type<NotificationChannel[]>()
    .default(["in_app"]),
  mediumPriorityChannels: jsonb("medium_priority_channels")
    .$type<NotificationChannel[]>()
    .default(["in_app"]),
  highPriorityChannels: jsonb("high_priority_channels")
    .$type<NotificationChannel[]>()
    .default(["in_app", "email"]),
  criticalPriorityChannels: jsonb("critical_priority_channels")
    .$type<NotificationChannel[]>()
    .default(["in_app", "email", "web_push"]),
  quietHoursStart: text("quiet_hours_start"), // HH:MM format
  quietHoursEnd: text("quiet_hours_end"),
  email: text("email"),
  phoneNumber: text("phone_number"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertNotificationPreferencesSchema = createInsertSchema(notificationPreferences);
export type NotificationPreferences = typeof notificationPreferences.$inferSelect;
export type InsertNotificationPreferences = typeof notificationPreferences.$inferInsert;

// Push Subscriptions Table
export const pushSubscriptions = pgTable("push_subscriptions", {
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  endpoint: text("endpoint").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPushSubscriptionSchema = createInsertSchema(pushSubscriptions);
export type PushSubscription = typeof pushSubscriptions.$inferSelect;
export type InsertPushSubscription = typeof pushSubscriptions.$inferInsert;

// Notification Logs Table
export const notificationLogs = pgTable("notification_logs", {
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  channel: text("channel").$type<NotificationChannel>().notNull(),
  priority: text("priority").notNull(),
  status: text("status").$type<NotificationStatus>().notNull(),
  alertId: text("alert_id"),
  title: text("title"),
  message: text("message").notNull(),
  sentAt: timestamp("sent_at"),
  deliveredAt: timestamp("delivered_at"),
  failureReason: text("failure_reason"),
  retryCount: integer("retry_count").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertNotificationLogSchema = createInsertSchema(notificationLogs);
export type NotificationLog = typeof notificationLogs.$inferSelect;
export type InsertNotificationLog = typeof notificationLogs.$inferInsert;

// Notification payload schema for API
export const notificationPayloadSchema = z.object({
  recipientId: z.number(),
  priority: z.enum(["low", "medium", "high", "critical"]),
  title: z.string(),
  message: z.string(),
  alertId: z.string().optional(),
  patientId: z.string().optional(),
  patientName: z.string().optional(),
  roomNumber: z.string().optional(),
  actionUrl: z.string().optional(),
  channelOverride: z.array(z.enum(notificationChannels)).optional(),
});

export type NotificationPayload = z.infer<typeof notificationPayloadSchema>;

// Medications Table
export const medications = pgTable("medications", {
  id: text("id").primaryKey(),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id),
  name: text("name").notNull(),
  dosage: text("dosage").notNull(),
  frequency: text("frequency").notNull(),
  startDate: text("start_date").notNull(),
  endDate: text("end_date"),
  active: boolean("active").default(true).notNull(),
});

export const insertMedicationSchema = createInsertSchema(medications);
export type Medication = typeof medications.$inferSelect;
export type InsertMedication = typeof medications.$inferInsert;

// Medication Logs Table (Taken/Given tracking)
export const medicationLogs = pgTable("medication_logs", {
  id: text("id").primaryKey(),
  medicationId: text("medication_id")
    .notNull()
    .references(() => medications.id),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id),
  takenAt: text("taken_at").notNull(),
  givenBy: text("given_by").notNull(), // Nurse/Doctor name
  status: text("status").notNull(), // 'taken', 'missed', 'refused'
  notes: text("notes"),
});

export const insertMedicationLogSchema = createInsertSchema(medicationLogs);
export type MedicationLog = typeof medicationLogs.$inferSelect;
export type InsertMedicationLog = typeof medicationLogs.$inferInsert;

// Prescriptions Table
export const prescriptions = pgTable("prescriptions", {
  id: text("id").primaryKey(),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id),
  doctorName: text("doctor_name").notNull(),
  medicationDetails: text("medication_details").notNull(),
  instructions: text("instructions").notNull(),
  date: text("date").notNull(),
  status: text("status").notNull().default("pending"), // pending, acknowledged, administered, completed
  priority: text("priority").notNull().default("normal"), // low, normal, high, urgent
});

export const insertPrescriptionSchema = createInsertSchema(prescriptions);
export type Prescription = typeof prescriptions.$inferSelect;
export type InsertPrescription = typeof prescriptions.$inferInsert;

// Patient Reports Table
export const patientReports = pgTable("patient_reports", {
  id: text("id").primaryKey(),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id),
  type: text("type").notNull(), // 'lab', 'scan', 'other'
  title: text("title").notNull(),
  fileUrl: text("file_url").notNull(),
  uploadedAt: text("uploaded_at").notNull(),
  description: text("description"),
});

export const insertPatientReportSchema = createInsertSchema(patientReports);
export type PatientReport = typeof patientReports.$inferSelect;
export type InsertPatientReport = typeof patientReports.$inferInsert;

// Daily Checks Table
export const dailyChecks = pgTable("daily_checks", {
  id: text("id").primaryKey(),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id),
  checkTime: text("check_time").notNull(),
  checkedBy: text("checked_by").notNull(),
  nextCheckTime: text("next_check_time").notNull(),
  status: text("status").notNull(), // 'normal', 'abnormal'
  notes: text("notes"),
});

export const insertDailyCheckSchema = createInsertSchema(dailyChecks);
export type DailyCheck = typeof dailyChecks.$inferSelect;
export type InsertDailyCheck = typeof dailyChecks.$inferInsert;

// Vital Sign Annotations Table
export const vitalAnnotations = pgTable("vital_annotations", {
  id: text("id").primaryKey(),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id),
  vitalType: text("vital_type").notNull(), // 'heartRate', 'oxygenSaturation', etc.
  vitalValue: doublePrecision("vital_value").notNull(),
  timestamp: text("timestamp").notNull(),
  annotation: text("annotation").notNull(),
  reason: text("reason").notNull(), // 'exercise', 'medication', 'procedure', 'error', 'expected', 'other'
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull(),
});

export const insertVitalAnnotationSchema = createInsertSchema(vitalAnnotations);
export type VitalAnnotation = typeof vitalAnnotations.$inferSelect;
export type InsertVitalAnnotation = typeof vitalAnnotations.$inferInsert;

// Assignments Table
export const assignments = pgTable("assignments", {
  id: text("id").primaryKey(),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  role: text("role").notNull(), // 'primary', 'secondary'
  startTime: text("start_time").notNull(),
  endTime: text("end_time"),
  active: boolean("active").default(true).notNull(),
});

export const insertAssignmentSchema = createInsertSchema(assignments);
export type Assignment = typeof assignments.$inferSelect;
export type InsertAssignment = typeof assignments.$inferInsert;

// IoT Devices Table
export const devices = pgTable("devices", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(), // 'monitor', 'pump', 'ventilator', 'other'
  status: text("status").notNull().default("offline"), // 'online', 'offline', 'maintenance', 'error'
  batteryLevel: integer("battery_level").default(100),
  patientId: text("patient_id").references(() => patients.id), // Nullable if not assigned
  lastHeartbeat: text("last_heartbeat"),
});

export const insertDeviceSchema = createInsertSchema(devices);
export type Device = typeof devices.$inferSelect;
export type InsertDevice = typeof devices.$inferInsert;

// Messages Table (Chat)
export const messages = pgTable("messages", {
  id: text("id").primaryKey(),
  senderId: integer("sender_id")
    .notNull()
    .references(() => users.id),
  receiverId: integer("receiver_id").references(() => users.id), // Nullable for group/broadcast
  content: text("content").notNull(),
  timestamp: text("timestamp").notNull(),
  read: boolean("read").default(false).notNull(),
  type: text("type").default("text"), // 'text', 'image', 'system'
});

export const insertMessageSchema = createInsertSchema(messages);
export type Message = typeof messages.$inferSelect;
export type InsertMessage = typeof messages.$inferInsert;

// ==================== EMERGENCY SYSTEM SCHEMAS ====================

// Emergency Triage Levels
export const triageLevels = ["immediate", "urgent", "delayed", "minor", "deceased"] as const;
export type TriageLevel = (typeof triageLevels)[number];

// Emergency Conditions
export const emergencyConditions = [
  "cardiac_arrest",
  "stroke",
  "respiratory_failure",
  "septic_shock",
  "trauma",
  "drug_overdose",
  "anaphylaxis",
  "diabetic_emergency",
  "seizure",
  "internal_bleeding",
  "unknown",
] as const;
export type EmergencyCondition = (typeof emergencyConditions)[number];

// Emergency Triage Table
export const emergencyTriage = pgTable("emergency_triage", {
  id: text("id").primaryKey(),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id),
  triageLevel: text("triage_level").$type<TriageLevel>().notNull(),
  triageScore: integer("triage_score").notNull(), // 1-100, higher = more urgent
  predictedCondition: text("predicted_condition").$type<EmergencyCondition>().notNull(),
  conditionProbability: doublePrecision("condition_probability").notNull(), // 0-1
  timeToIntervention: integer("time_to_intervention"), // seconds recommended
  aiRecommendedActions: jsonb("ai_recommended_actions").$type<string[]>().notNull(),
  riskFactors: jsonb("risk_factors").$type<string[]>().notNull(),
  vitalsSnapshot: jsonb("vitals_snapshot").$type<VitalSigns>().notNull(),
  isEmergency: boolean("is_emergency").default(false).notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  acknowledgedBy: integer("acknowledged_by").references(() => users.id),
  acknowledgedAt: text("acknowledged_at"),
});

export const insertEmergencyTriageSchema = createInsertSchema(emergencyTriage);
export type EmergencyTriage = typeof emergencyTriage.$inferSelect;
export type InsertEmergencyTriage = typeof emergencyTriage.$inferInsert;

// Patient Medical History Table (for auto-fetch feature)
export const medicalHistory = pgTable("medical_history", {
  id: text("id").primaryKey(),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id),
  healthId: text("health_id"), // Aadhaar-linked health ID or equivalent
  bloodType: text("blood_type"), // A+, A-, B+, B-, AB+, AB-, O+, O-
  allergies: jsonb("allergies").$type<string[]>().default([]),
  chronicConditions: jsonb("chronic_conditions").$type<string[]>().default([]),
  pastSurgeries: jsonb("past_surgeries")
    .$type<{ name: string; date: string; notes?: string }[]>()
    .default([]),
  pastDiseases: jsonb("past_diseases")
    .$type<{ name: string; diagnosedDate: string; resolvedDate?: string }[]>()
    .default([]),
  currentMedications: jsonb("current_medications")
    .$type<{ name: string; dosage: string; frequency: string }[]>()
    .default([]),
  familyHistory: jsonb("family_history").$type<string[]>().default([]),
  emergencyContacts: jsonb("emergency_contacts")
    .$type<{ name: string; relationship: string; phone: string }[]>()
    .default([]),
  lastUpdated: text("last_updated").notNull(),
  dataSource: text("data_source"), // 'manual', 'health_id', 'hospital_records'
});

export const insertMedicalHistorySchema = createInsertSchema(medicalHistory);
export type MedicalHistory = typeof medicalHistory.$inferSelect;
export type InsertMedicalHistory = typeof medicalHistory.$inferInsert;

// Emergency Protocols Table
export const emergencyProtocols = pgTable("emergency_protocols", {
  id: text("id").primaryKey(),
  condition: text("condition").$type<EmergencyCondition>().notNull(),
  protocolName: text("protocol_name").notNull(),
  source: text("source").notNull(), // 'WHO', 'AHA', 'ACLS', 'BLS', 'Hospital Protocol'
  steps: jsonb("steps")
    .$type<{ order: number; action: string; timeframe?: string; critical?: boolean }[]>()
    .notNull(),
  medications: jsonb("medications")
    .$type<{ name: string; dosage: string; route: string; notes?: string }[]>()
    .default([]),
  contraindications: jsonb("contraindications").$type<string[]>().default([]),
  equipmentNeeded: jsonb("equipment_needed").$type<string[]>().default([]),
  teamRequired: jsonb("team_required").$type<string[]>().default([]),
  successRate: doublePrecision("success_rate"), // historical success rate percentage
  lastUpdated: text("last_updated").notNull(),
});

export const insertEmergencyProtocolSchema = createInsertSchema(emergencyProtocols);
export type EmergencyProtocol = typeof emergencyProtocols.$inferSelect;
export type InsertEmergencyProtocol = typeof emergencyProtocols.$inferInsert;

// Emergency Events Log Table
export const emergencyEvents = pgTable("emergency_events", {
  id: text("id").primaryKey(),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id),
  eventType: text("event_type").$type<EmergencyCondition>().notNull(),
  detectedAt: text("detected_at").notNull(),
  detectionMethod: text("detection_method").notNull(), // 'ai_prediction', 'vital_threshold', 'manual'
  severity: text("severity").notNull(), // 'warning', 'critical', 'life_threatening'
  vitalsAtDetection: jsonb("vitals_at_detection").$type<VitalSigns>().notNull(),
  aiPredictions: jsonb("ai_predictions")
    .$type<{
      cardiacArrestRisk: number;
      strokeRisk: number;
      respiratoryFailureRisk: number;
      sepsisRisk: number;
      shockRisk: number;
      overallDeteriorationRisk: number;
    }>()
    .notNull(),
  actionsRecommended: jsonb("actions_recommended").$type<string[]>().notNull(),
  actionsTaken: jsonb("actions_taken")
    .$type<{ action: string; takenBy: string; takenAt: string }[]>()
    .default([]),
  outcome: text("outcome"), // 'resolved', 'escalated', 'transferred_icu', 'stable', 'deceased'
  resolvedAt: text("resolved_at"),
  responseTimeSeconds: integer("response_time_seconds"),
  notes: text("notes"),
});

export const insertEmergencyEventSchema = createInsertSchema(emergencyEvents);
export type EmergencyEvent = typeof emergencyEvents.$inferSelect;
export type InsertEmergencyEvent = typeof emergencyEvents.$inferInsert;

// Instant Report Analysis Table
export const reportAnalysis = pgTable("report_analysis", {
  id: text("id").primaryKey(),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id),
  reportType: text("report_type").notNull(), // 'ecg', 'xray', 'ct_scan', 'blood_test', 'mri'
  originalReportId: text("original_report_id").references(() => patientReports.id),
  analysisTime: integer("analysis_time").notNull(), // milliseconds taken for analysis
  findings: jsonb("findings")
    .$type<{ finding: string; severity: string; confidence: number }[]>()
    .notNull(),
  abnormalities: jsonb("abnormalities").$type<string[]>().default([]),
  criticalAlerts: jsonb("critical_alerts").$type<string[]>().default([]),
  recommendations: jsonb("recommendations").$type<string[]>().default([]),
  aiConfidence: doublePrecision("ai_confidence").notNull(),
  analyzedAt: text("analyzed_at").notNull(),
  reviewedBy: integer("reviewed_by").references(() => users.id),
  reviewedAt: text("reviewed_at"),
  reviewNotes: text("review_notes"),
});

export const insertReportAnalysisSchema = createInsertSchema(reportAnalysis);
export type ReportAnalysis = typeof reportAnalysis.$inferSelect;
export type InsertReportAnalysis = typeof reportAnalysis.$inferInsert;

// Emergency AI Predictions Response Schema (for API)
export const emergencyPredictionSchema = z.object({
  patientId: z.string(),
  timestamp: z.string(),
  predictions: z.object({
    cardiacArrestRisk: z.number().min(0).max(100),
    strokeRisk: z.number().min(0).max(100),
    respiratoryFailureRisk: z.number().min(0).max(100),
    sepsisRisk: z.number().min(0).max(100),
    shockRisk: z.number().min(0).max(100),
    organFailureRisk: z.number().min(0).max(100),
    overallDeteriorationRisk: z.number().min(0).max(100),
  }),
  triageLevel: z.enum(triageLevels),
  predictedCondition: z.enum(emergencyConditions),
  conditionProbability: z.number().min(0).max(1),
  immediateActions: z.array(
    z.object({
      action: z.string(),
      priority: z.enum(["critical", "high", "medium", "low"]),
      timeframe: z.string().optional(),
    })
  ),
  requiresImmediate: z.boolean(),
  confidence: z.number().min(0).max(1),
});

export type EmergencyPrediction = z.infer<typeof emergencyPredictionSchema>;

// Emergency Chatbot Query Schema
export const emergencyChatQuerySchema = z.object({
  query: z.string(),
  patientId: z.string().optional(),
  context: z.enum(["protocol", "dosage", "survival_rate", "emergency_action", "general"]),
});

export type EmergencyChatQuery = z.infer<typeof emergencyChatQuerySchema>;

// Emergency Chatbot Response Schema
export const emergencyChatResponseSchema = z.object({
  answer: z.string(),
  sources: z.array(z.string()),
  protocols: z
    .array(
      z.object({
        name: z.string(),
        source: z.string(),
        relevance: z.number(),
      })
    )
    .optional(),
  medications: z
    .array(
      z.object({
        name: z.string(),
        dosage: z.string(),
        route: z.string(),
        warnings: z.array(z.string()).optional(),
      })
    )
    .optional(),
  confidence: z.number().min(0).max(1),
  disclaimer: z.string(),
});

export type EmergencyChatResponse = z.infer<typeof emergencyChatResponseSchema>;

// Report Analysis Request Schema
export const reportAnalysisRequestSchema = z.object({
  patientId: z.string(),
  reportType: z.enum(["ecg", "xray", "ct_scan", "blood_test", "mri"]),
  reportData: z.string(), // Base64 encoded or URL
  urgency: z.enum(["routine", "urgent", "stat"]).optional(),
});

export type ReportAnalysisRequest = z.infer<typeof reportAnalysisRequestSchema>;

// Instant Report Analysis Response Schema
export const instantReportAnalysisSchema = z.object({
  reportType: z.string(),
  analysisTimeMs: z.number(),
  findings: z.array(
    z.object({
      finding: z.string(),
      severity: z.enum(["normal", "mild", "moderate", "severe", "critical"]),
      confidence: z.number().min(0).max(1),
      location: z.string().optional(),
    })
  ),
  summary: z.string(),
  criticalAlerts: z.array(z.string()),
  recommendations: z.array(z.string()),
  requiresImmediateAttention: z.boolean(),
  confidence: z.number().min(0).max(1),
});

export type InstantReportAnalysis = z.infer<typeof instantReportAnalysisSchema>;
