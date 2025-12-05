import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import {
  type Patient,
  type Alert,
  type WardSummary,
  type VitalSigns,
  type RiskLevel,
  type User,
  type InsertUser,
  type InsertPatient,
  type Medication,
  type InsertMedication,
  type MedicationLog,
  type InsertMedicationLog,
  type Prescription,
  type InsertPrescription,
  type PatientReport,
  type InsertPatientReport,
  type DailyCheck,
  type InsertDailyCheck,
  type VitalAnnotation,
  type InsertVitalAnnotation,
  type Assignment,
  type InsertAssignment,
  type Device,
  type InsertDevice,
  type Message,
  type InsertMessage,
  patients,
  alerts,
  users,
  medications,
  medicationLogs,
  prescriptions,
  patientReports,
  dailyChecks,
  vitalAnnotations,
  assignments,
  devices,
  messages,
} from "@shared/schema";
import { vitalRanges } from "@shared/schema";
import { randomUUID } from "crypto";
import { db, pool } from "./db";
import { eq, desc } from "drizzle-orm";
import session from "express-session";
import createMemoryStore from "memorystore";
import connectPgSimple from "connect-pg-simple";
import { WebSocketServer, WebSocket } from "ws";

const MemoryStore = createMemoryStore(session);
const PostgresStore = connectPgSimple(session);

export interface IStorage {
  getPatients(): Promise<Patient[]>;
  getPatient(id: string): Promise<Patient | undefined>;
  getAlerts(): Promise<Alert[]>;
  getWardSummary(): Promise<WardSummary>;
  acknowledgeAlert(alertId: string): Promise<Alert | undefined>;
  updatePatientVitals(patientId: string, vitals: VitalSigns): Promise<Patient | undefined>;
  createPatient(patient: InsertPatient): Promise<Patient>;

  // Clinical Data Methods
  getMedications(patientId: string): Promise<Medication[]>;
  addMedication(medication: InsertMedication): Promise<Medication>;
  getMedicationLogs(patientId: string): Promise<MedicationLog[]>;
  logMedication(log: InsertMedicationLog): Promise<MedicationLog>;
  getPrescriptions(patientId: string): Promise<Prescription[]>;
  addPrescription(prescription: InsertPrescription): Promise<Prescription>;
  getPatientReports(patientId: string): Promise<PatientReport[]>;
  addPatientReport(report: InsertPatientReport): Promise<PatientReport>;
  getDailyChecks(patientId: string): Promise<DailyCheck[]>;
  addDailyCheck(check: InsertDailyCheck): Promise<DailyCheck>;
  markPatientNormal(patientId: string): Promise<Patient | undefined>;
  markPatientCritical(patientId: string): Promise<Patient | undefined>;
  markPatientHighRisk(patientId: string): Promise<Patient | undefined>;
  getVitalAnnotations(patientId: string): Promise<VitalAnnotation[]>;
  addVitalAnnotation(annotation: InsertVitalAnnotation): Promise<VitalAnnotation>;
  getUsers(): Promise<User[]>;

  // User Management Methods (for 2FA support)
  getUser(id: number): Promise<User | undefined>;
  getUserById(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, updates: Partial<User>): Promise<User | undefined>;
  verifyPassword(user: User, password: string): Promise<boolean>;

  // New Features
  getAssignments(userId: number): Promise<Assignment[]>;
  assignPatient(assignment: InsertAssignment): Promise<Assignment>;
  getDevices(): Promise<Device[]>;
  addDevice(device: InsertDevice): Promise<Device>;
  updateDeviceStatus(id: string, status: string): Promise<Device | undefined>;
  getMessages(userId: number): Promise<Message[]>;
  sendMessage(message: InsertMessage): Promise<Message>;
}

// ... (keep helper functions generateRandomVitals, generateVitalsHistory, calculateRiskScore, getAbnormalVitals, patientNames, diagnoses, wards) ...
function generateRandomVitals(riskLevel: RiskLevel = "low"): VitalSigns {
  const now = new Date().toISOString();

  let heartRate: number,
    systolic: number,
    diastolic: number,
    spo2: number,
    temp: number,
    respRate: number;

  switch (riskLevel) {
    case "critical":
      heartRate = Math.random() < 0.5 ? 45 + Math.random() * 10 : 115 + Math.random() * 25;
      systolic = Math.random() < 0.5 ? 75 + Math.random() * 15 : 160 + Math.random() * 30;
      diastolic = Math.random() < 0.5 ? 45 + Math.random() * 15 : 100 + Math.random() * 15;
      spo2 = 85 + Math.random() * 8;
      temp = Math.random() < 0.5 ? 35 + Math.random() * 1 : 38.5 + Math.random() * 1.5;
      respRate = Math.random() < 0.5 ? 8 + Math.random() * 4 : 26 + Math.random() * 8;
      break;
    case "high":
      heartRate = Math.random() < 0.5 ? 50 + Math.random() * 8 : 105 + Math.random() * 15;
      systolic = Math.random() < 0.5 ? 85 + Math.random() * 10 : 145 + Math.random() * 20;
      diastolic = Math.random() < 0.5 ? 55 + Math.random() * 8 : 92 + Math.random() * 12;
      spo2 = 90 + Math.random() * 5;
      temp = Math.random() < 0.5 ? 35.5 + Math.random() * 0.5 : 37.5 + Math.random() * 1;
      respRate = Math.random() < 0.5 ? 10 + Math.random() * 3 : 22 + Math.random() * 5;
      break;
    case "medium":
      heartRate = 55 + Math.random() * 50;
      systolic = 100 + Math.random() * 45;
      diastolic = 65 + Math.random() * 28;
      spo2 = 93 + Math.random() * 5;
      temp = 36 + Math.random() * 1.5;
      respRate = 11 + Math.random() * 12;
      break;
    default:
      heartRate = 65 + Math.random() * 30;
      systolic = 110 + Math.random() * 25;
      diastolic = 70 + Math.random() * 15;
      spo2 = 96 + Math.random() * 4;
      temp = 36.3 + Math.random() * 0.8;
      respRate = 14 + Math.random() * 5;
  }

  return {
    heartRate: Math.round(heartRate),
    bloodPressureSystolic: Math.round(systolic),
    bloodPressureDiastolic: Math.round(diastolic),
    oxygenSaturation: Math.round(spo2 * 10) / 10,
    temperature: Math.round(temp * 10) / 10,
    respiratoryRate: Math.round(respRate),
    timestamp: now,
  };
}

function generateVitalsHistory(riskLevel: RiskLevel, count: number = 24): VitalSigns[] {
  const history: VitalSigns[] = [];
  const now = new Date();

  for (let i = count - 1; i >= 0; i--) {
    const timestamp = new Date(now.getTime() - i * 30 * 60 * 1000);
    const vitals = generateRandomVitals(riskLevel);
    vitals.timestamp = timestamp.toISOString();
    history.push(vitals);
  }

  return history;
}

function calculateRiskScore(
  vitals: VitalSigns,
  history: VitalSigns[] = []
): { level: RiskLevel; score: number } {
  let score = 0;
  let abnormalCount = 0;

  // Heart Rate
  if (
    vitals.heartRate < vitalRanges.heartRate.min ||
    vitals.heartRate > vitalRanges.heartRate.max
  ) {
    const deviation =
      vitals.heartRate < vitalRanges.heartRate.min
        ? (vitalRanges.heartRate.min - vitals.heartRate) / 10
        : (vitals.heartRate - vitalRanges.heartRate.max) / 10;
    score += Math.min(25, deviation * 8);
    abnormalCount++;
  }

  // Blood Pressure
  if (
    vitals.bloodPressureSystolic < vitalRanges.bloodPressureSystolic.min ||
    vitals.bloodPressureSystolic > vitalRanges.bloodPressureSystolic.max
  ) {
    const deviation =
      vitals.bloodPressureSystolic < vitalRanges.bloodPressureSystolic.min
        ? (vitalRanges.bloodPressureSystolic.min - vitals.bloodPressureSystolic) / 10
        : (vitals.bloodPressureSystolic - vitalRanges.bloodPressureSystolic.max) / 10;
    score += Math.min(20, deviation * 5);
    abnormalCount++;
  }

  // SpO2 (Critical factor)
  if (vitals.oxygenSaturation < vitalRanges.oxygenSaturation.min) {
    const deviation = vitalRanges.oxygenSaturation.min - vitals.oxygenSaturation;
    score += Math.min(30, deviation * 6);
    abnormalCount++;
  }

  // Temperature
  if (
    vitals.temperature < vitalRanges.temperature.min ||
    vitals.temperature > vitalRanges.temperature.max
  ) {
    const deviation =
      vitals.temperature < vitalRanges.temperature.min
        ? (vitalRanges.temperature.min - vitals.temperature) * 10
        : (vitals.temperature - vitalRanges.temperature.max) * 10;
    score += Math.min(15, deviation * 5);
    abnormalCount++;
  }

  // Respiratory Rate
  if (
    vitals.respiratoryRate < vitalRanges.respiratoryRate.min ||
    vitals.respiratoryRate > vitalRanges.respiratoryRate.max
  ) {
    const deviation =
      vitals.respiratoryRate < vitalRanges.respiratoryRate.min
        ? vitalRanges.respiratoryRate.min - vitals.respiratoryRate
        : vitals.respiratoryRate - vitalRanges.respiratoryRate.max;
    score += Math.min(20, deviation * 3);
    abnormalCount++;
  }

  // Trend Analysis
  if (history.length >= 2) {
    const prev = history[history.length - 1];

    // Rapid HR increase (> 15 bpm)
    if (vitals.heartRate - prev.heartRate > 15) score += 10;

    // Rapid SpO2 drop (> 3%)
    if (prev.oxygenSaturation - vitals.oxygenSaturation > 3) score += 15;

    // Rapid BP drop (Systolic > 20 mmHg)
    if (prev.bloodPressureSystolic - vitals.bloodPressureSystolic > 20) score += 10;
  }

  if (abnormalCount >= 3) score += 15;
  if (abnormalCount >= 4) score += 10;

  score = Math.min(100, Math.round(score));

  let level: RiskLevel;
  if (score >= 75) level = "critical";
  else if (score >= 50) level = "high";
  else if (score >= 25) level = "medium";
  else level = "low";

  return { level, score };
}

function getAbnormalVitals(vitals: VitalSigns): string[] {
  const abnormal: string[] = [];

  if (
    vitals.heartRate < vitalRanges.heartRate.min ||
    vitals.heartRate > vitalRanges.heartRate.max
  ) {
    abnormal.push("Heart Rate");
  }
  if (
    vitals.bloodPressureSystolic < vitalRanges.bloodPressureSystolic.min ||
    vitals.bloodPressureSystolic > vitalRanges.bloodPressureSystolic.max ||
    vitals.bloodPressureDiastolic < vitalRanges.bloodPressureDiastolic.min ||
    vitals.bloodPressureDiastolic > vitalRanges.bloodPressureDiastolic.max
  ) {
    abnormal.push("Blood Pressure");
  }
  if (vitals.oxygenSaturation < vitalRanges.oxygenSaturation.min) {
    abnormal.push("SpO2");
  }
  if (
    vitals.temperature < vitalRanges.temperature.min ||
    vitals.temperature > vitalRanges.temperature.max
  ) {
    abnormal.push("Temperature");
  }
  if (
    vitals.respiratoryRate < vitalRanges.respiratoryRate.min ||
    vitals.respiratoryRate > vitalRanges.respiratoryRate.max
  ) {
    abnormal.push("Respiratory Rate");
  }

  return abnormal;
}

const patientNames = [
  "John Smith",
  "Sarah Johnson",
  "Michael Brown",
  "Emily Davis",
  "Robert Wilson",
  "Jennifer Martinez",
  "William Anderson",
  "Elizabeth Taylor",
  "James Thomas",
  "Maria Garcia",
  "David Lee",
  "Linda White",
];

const diagnoses = [
  "Acute Pneumonia",
  "Congestive Heart Failure",
  "Type 2 Diabetes with Complications",
  "Post-Surgical Recovery - Cardiac",
  "Sepsis",
  "Acute Respiratory Distress",
  "Hypertensive Crisis",
  "Chronic Kidney Disease Stage 4",
  "Acute Myocardial Infarction",
  "Severe COPD Exacerbation",
  "Stroke Recovery",
  "Post-Operative Monitoring",
];

const wards = ["ICU", "CCU", "General Ward A", "General Ward B", "Surgical Ward", "Emergency"];

export class MemStorage implements IStorage {
  private patients: Map<string, Patient>;
  private alerts: Map<string, Alert>;

  private users: Map<number, User>;
  private medications: Map<string, Medication>;
  private medicationLogs: Map<string, MedicationLog>;
  private prescriptions: Map<string, Prescription>;
  private patientReports: Map<string, PatientReport>;
  private dailyChecks: Map<string, DailyCheck>;
  private vitalAnnotationsMap: Map<string, VitalAnnotation>;
  private assignments: Map<string, Assignment>;
  private devices: Map<string, Device>;
  private messages: Map<string, Message>;
  private currentUserId: number;
  sessionStore: session.Store;
  private wss: WebSocketServer | null = null;

  constructor() {
    this.patients = new Map();
    this.alerts = new Map();

    this.users = new Map();
    this.medications = new Map();
    this.medicationLogs = new Map();
    this.prescriptions = new Map();
    this.patientReports = new Map();
    this.dailyChecks = new Map();
    this.vitalAnnotationsMap = new Map();
    this.assignments = new Map();
    this.devices = new Map();
    this.messages = new Map();
    this.currentUserId = 1;
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000,
    });
    this.initializeData();
    this.startSimulation();
  }

  setWss(wss: WebSocketServer) {
    this.wss = wss;
  }

  private broadcast(type: string, data: any) {
    if (this.wss) {
      this.wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({ type, data }));
        }
      });
    }
  }

  private initializeData() {
    const riskDistribution: RiskLevel[] = [
      "low",
      "low",
      "low",
      "medium",
      "medium",
      "high",
      "critical",
      "low",
      "medium",
      "low",
      "high",
      "low",
    ];

    for (let i = 0; i < 12; i++) {
      const id = randomUUID();
      const riskLevel = riskDistribution[i];
      const vitals = generateRandomVitals(riskLevel);
      const history = generateVitalsHistory(riskLevel, 24);
      const { score } = calculateRiskScore(vitals, history);

      const admissionDate = new Date();
      admissionDate.setDate(admissionDate.getDate() - Math.floor(Math.random() * 7 + 1));

      const patient: Patient = {
        id,
        name: patientNames[i],
        age: 45 + Math.floor(Math.random() * 40),
        gender: Math.random() > 0.5 ? "male" : "female",
        roomNumber: `${Math.floor(Math.random() * 4 + 1)}${String(Math.floor(Math.random() * 20 + 1)).padStart(2, "0")}`,
        ward: wards[Math.floor(Math.random() * wards.length)],
        admissionDate: admissionDate.toISOString(),
        diagnosis: diagnoses[i],
        riskLevel,
        riskScore: score,
        currentVitals: vitals,
        vitalsHistory: history,
      };

      this.patients.set(id, patient);

      if (riskLevel === "critical" || riskLevel === "high") {
        this.createAlertForPatient(patient);
      }
    }
  }

  private createAlertForPatient(patient: Patient) {
    const abnormalVitals = getAbnormalVitals(patient.currentVitals);
    if (abnormalVitals.length === 0) return;

    const alertId = randomUUID();
    const alert: Alert = {
      id: alertId,
      patientId: patient.id,
      patientName: patient.name,
      roomNumber: patient.roomNumber,
      type: patient.riskLevel === "critical" ? "Critical Deterioration" : "Risk Elevated",
      message:
        patient.riskLevel === "critical"
          ? `Critical vital sign abnormalities detected. Immediate attention required.`
          : `Elevated risk detected. Multiple vital signs outside normal range.`,
      severity: patient.riskLevel === "critical" ? "critical" : "warning",
      triggeredVitals: abnormalVitals,
      timestamp: new Date().toISOString(),
      status: "active",
    };

    this.alerts.set(alertId, alert);
    this.broadcast("alert", alert);

    // Send SMS notification for critical patients
    if (patient.riskLevel === "critical") {
      this.sendCriticalPatientSMS(patient);
    }
  }

  private async sendCriticalPatientSMS(patient: Patient) {
    try {
      // Dynamic import to avoid circular dependency
      const { sendEmergencySMS, isTwilioConfigured } = await import("./twilio-service");

      if (!isTwilioConfigured()) {
        console.log(`📱 [SMS Demo] Critical alert for ${patient.name} (Room ${patient.roomNumber})`);
        console.log(`   Would send SMS: Patient ${patient.name} is CRITICAL!`);
        console.log(`   Vitals - HR: ${patient.currentVitals.heartRate}, SpO2: ${patient.currentVitals.oxygenSaturation}%`);
        return;
      }

      // Get configured phone number from environment
      const doctorPhone = process.env.EMERGENCY_DOCTOR_PHONE || process.env.TWILIO_TO_NUMBER;

      if (!doctorPhone) {
        console.warn("⚠️ No doctor phone configured for critical alerts");
        return;
      }

      const emergencyData = {
        patientName: patient.name,
        roomNumber: patient.roomNumber,
        emergencyType: "Critical Deterioration" as const,
        severity: "critical" as const,
        vitals: {
          heartRate: patient.currentVitals.heartRate,
          spo2: patient.currentVitals.oxygenSaturation,
          bloodPressure: `${patient.currentVitals.bloodPressureSystolic}/${patient.currentVitals.bloodPressureDiastolic}`,
          temperature: patient.currentVitals.temperature,
        },
      };

      const result = await sendEmergencySMS(doctorPhone, emergencyData);

      if (result.success) {
        console.log(`✅ Critical patient SMS sent for ${patient.name} to ${doctorPhone}`);
      } else {
        console.error(`❌ Failed to send critical SMS: ${result.error}`);
      }
    } catch (error) {
      console.error("Error sending critical patient SMS:", error);
    }
  }

  private startSimulation() {
    setInterval(() => {
      this.patients.forEach((patient, id) => {
        const newVitals = generateRandomVitals(patient.riskLevel as RiskLevel);
        const updatedHistory = [
          ...((patient.vitalsHistory as VitalSigns[]) || []),
          newVitals,
        ].slice(-24);
        const { level, score } = calculateRiskScore(newVitals, updatedHistory);

        const previousLevel = patient.riskLevel;

        patient.currentVitals = newVitals;
        patient.vitalsHistory = updatedHistory;
        patient.riskLevel = level;
        patient.riskScore = score;

        this.patients.set(id, patient);

        if (
          (level === "critical" || level === "high") &&
          previousLevel !== "critical" &&
          previousLevel !== "high"
        ) {
          this.createAlertForPatient(patient);
        }

        // Broadcast updates occasionally or on significant change
        if (Math.random() < 0.1) {
          // Throttle updates to avoid flooding
          this.broadcast("patient_update", patient);
        }
      });
    }, 500); // Update vitals every 0.5 seconds for live monitoring
  }

  async getPatients(): Promise<Patient[]> {
    return Array.from(this.patients.values());
  }

  async getPatient(id: string): Promise<Patient | undefined> {
    return this.patients.get(id);
  }

  async getAlerts(): Promise<Alert[]> {
    return Array.from(this.alerts.values()).sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }

  async getWardSummary(): Promise<WardSummary> {
    const patients = Array.from(this.patients.values());
    const alerts = Array.from(this.alerts.values());

    return {
      totalPatients: patients.length,
      lowRisk: patients.filter((p) => p.riskLevel === "low").length,
      mediumRisk: patients.filter((p) => p.riskLevel === "medium").length,
      highRisk: patients.filter((p) => p.riskLevel === "high").length,
      criticalRisk: patients.filter((p) => p.riskLevel === "critical").length,
      activeAlerts: alerts.filter((a) => a.status === "active").length,
    };
  }

  async acknowledgeAlert(alertId: string): Promise<Alert | undefined> {
    const alert = this.alerts.get(alertId);
    if (alert) {
      alert.status = "acknowledged";
      this.alerts.set(alertId, alert);
      this.broadcast("alert_update", alert);
    }
    return alert;
  }

  async updatePatientVitals(patientId: string, vitals: VitalSigns): Promise<Patient | undefined> {
    const patient = this.patients.get(patientId);
    if (patient) {
      const { level, score } = calculateRiskScore(
        vitals,
        (patient.vitalsHistory as VitalSigns[]) || []
      );
      patient.currentVitals = vitals;
      patient.riskLevel = level;
      patient.riskScore = score;
      patient.vitalsHistory = [...((patient.vitalsHistory as VitalSigns[]) || []), vitals].slice(
        -24
      );
      this.patients.set(patientId, patient);
      this.broadcast("patient_update", patient);
    }
    return patient;
  }

  async createPatient(insertPatient: InsertPatient): Promise<Patient> {
    const id = randomUUID();
    const patient: Patient = {
      ...insertPatient,
      id,
      riskLevel: "low",
      riskScore: 0,
      currentVitals: generateRandomVitals("low"),
      vitalsHistory: [],
    };
    this.patients.set(id, patient);
    this.broadcast("patient_update", patient);
    return patient;
  }

  async getMedications(patientId: string): Promise<Medication[]> {
    return Array.from(this.medications.values()).filter((m) => m.patientId === patientId);
  }

  async addMedication(insertMedication: InsertMedication): Promise<Medication> {
    const id = randomUUID();
    const medication: Medication = {
      ...insertMedication,
      id,
      active: true,
      endDate: insertMedication.endDate || null,
    };
    this.medications.set(id, medication);
    return medication;
  }

  async getMedicationLogs(patientId: string): Promise<MedicationLog[]> {
    return Array.from(this.medicationLogs.values())
      .filter((l) => l.patientId === patientId)
      .sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime());
  }

  async logMedication(insertLog: InsertMedicationLog): Promise<MedicationLog> {
    const id = randomUUID();
    const log: MedicationLog = { ...insertLog, id, notes: insertLog.notes || null };
    this.medicationLogs.set(id, log);
    return log;
  }

  async getPrescriptions(patientId: string): Promise<Prescription[]> {
    return Array.from(this.prescriptions.values()).filter((p) => p.patientId === patientId);
  }

  async addPrescription(insertPrescription: InsertPrescription): Promise<Prescription> {
    const id = randomUUID();
    const prescription: Prescription = {
      ...insertPrescription,
      id,
      status: insertPrescription.status || "pending",
      priority: insertPrescription.priority || "normal",
    };
    this.prescriptions.set(id, prescription);
    return prescription;
  }

  async getPatientReports(patientId: string): Promise<PatientReport[]> {
    return Array.from(this.patientReports.values())
      .filter((r) => r.patientId === patientId)
      .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
  }

  async addPatientReport(insertReport: InsertPatientReport): Promise<PatientReport> {
    const id = randomUUID();
    const report: PatientReport = {
      ...insertReport,
      id,
      description: insertReport.description || null,
    };
    this.patientReports.set(id, report);
    return report;
  }

  async getDailyChecks(patientId: string): Promise<DailyCheck[]> {
    return Array.from(this.dailyChecks.values())
      .filter((c) => c.patientId === patientId)
      .sort((a, b) => new Date(b.checkTime).getTime() - new Date(a.checkTime).getTime());
  }

  async addDailyCheck(insertCheck: InsertDailyCheck): Promise<DailyCheck> {
    const id = randomUUID();
    const check: DailyCheck = { ...insertCheck, id, notes: insertCheck.notes || null };
    this.dailyChecks.set(id, check);
    return check;
  }

  async markPatientNormal(patientId: string): Promise<Patient | undefined> {
    const patient = this.patients.get(patientId);
    if (patient) {
      patient.riskLevel = "low";
      patient.riskScore = 0;
      // Resolve active alerts
      this.alerts.forEach((alert) => {
        if (alert.patientId === patientId && alert.status === "active") {
          alert.status = "resolved";
          this.broadcast("alert_update", alert);
        }
      });
      this.patients.set(patientId, patient);
      this.broadcast("patient_update", patient);
    }
    return patient;
  }

  async markPatientCritical(patientId: string): Promise<Patient | undefined> {
    const patient = this.patients.get(patientId);
    if (patient) {
      patient.riskLevel = "critical";
      patient.riskScore = 100;
      this.patients.set(patientId, patient);
      this.createAlertForPatient(patient);
      this.broadcast("patient_update", patient);
    }
    return patient;
  }

  async markPatientHighRisk(patientId: string): Promise<Patient | undefined> {
    const patient = this.patients.get(patientId);
    if (patient) {
      patient.riskLevel = "high";
      patient.riskScore = 75;
      this.patients.set(patientId, patient);
      this.createAlertForPatient(patient);
      this.broadcast("patient_update", patient);
    }
    return patient;
  }

  async getVitalAnnotations(patientId: string): Promise<VitalAnnotation[]> {
    return Array.from(this.vitalAnnotationsMap.values())
      .filter((a) => a.patientId === patientId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async addVitalAnnotation(insertAnnotation: InsertVitalAnnotation): Promise<VitalAnnotation> {
    const id = randomUUID();
    const annotation: VitalAnnotation = { ...insertAnnotation, id };
    this.vitalAnnotationsMap.set(id, annotation);
    return annotation;
  }

  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find((user) => user.username === username);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.currentUserId++;
    const user: User = {
      ...insertUser,
      id,
      department: insertUser.department || null,
      specialization: insertUser.specialization || null,
      onDuty: insertUser.onDuty ?? true,
    };
    this.users.set(id, user);
    return user;
  }

  async getUserById(id: number): Promise<User | undefined> {
    return this.getUser(id);
  }

  async updateUser(id: number, updates: Partial<User>): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;
    const updatedUser = { ...user, ...updates };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async verifyPassword(user: User, password: string): Promise<boolean> {
    const scryptAsync = promisify(scrypt);
    const [hashed, salt] = user.password.split(".");
    const hashedBuf = Buffer.from(hashed, "hex");
    const suppliedBuf = (await scryptAsync(password, salt, 64)) as Buffer;
    return timingSafeEqual(hashedBuf, suppliedBuf);
  }

  async getAssignments(userId: number): Promise<Assignment[]> {
    return Array.from(this.assignments.values()).filter((a) => a.userId === userId && a.active);
  }

  async assignPatient(insertAssignment: InsertAssignment): Promise<Assignment> {
    const id = randomUUID();
    const assignment: Assignment = {
      ...insertAssignment,
      id,
      active: true,
      endTime: insertAssignment.endTime || null,
    };
    this.assignments.set(id, assignment);
    return assignment;
  }

  async getDevices(): Promise<Device[]> {
    return Array.from(this.devices.values());
  }

  async addDevice(insertDevice: InsertDevice): Promise<Device> {
    const id = randomUUID();
    const device: Device = {
      ...insertDevice,
      id,
      status: insertDevice.status || "offline",
      batteryLevel: insertDevice.batteryLevel || 100,
      patientId: insertDevice.patientId || null,
      lastHeartbeat: null,
    };
    this.devices.set(id, device);
    return device;
  }

  async updateDeviceStatus(id: string, status: string): Promise<Device | undefined> {
    const device = this.devices.get(id);
    if (device) {
      device.status = status;
      this.devices.set(id, device);
    }
    return device;
  }

  async getMessages(userId: number): Promise<Message[]> {
    return Array.from(this.messages.values())
      .filter((m) => m.receiverId === userId || m.senderId === userId)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }

  async sendMessage(insertMessage: InsertMessage): Promise<Message> {
    const id = randomUUID();
    const message: Message = {
      ...insertMessage,
      id,
      read: false,
      type: insertMessage.type || "text",
      receiverId: insertMessage.receiverId || null,
    };
    this.messages.set(id, message);
    return message;
  }
}

export class DatabaseStorage implements IStorage {
  sessionStore: session.Store;
  private wss: WebSocketServer | null = null;

  constructor() {
    this.sessionStore = new PostgresStore({
      pool: pool!,
      createTableIfMissing: true,
    });
    this.initializeData();
    this.startSimulation();
  }

  setWss(wss: WebSocketServer) {
    this.wss = wss;
  }

  private broadcast(type: string, data: any) {
    if (this.wss) {
      this.wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({ type, data }));
        }
      });
    }
  }

  private async initializeData() {
    // Check if data exists
    const existingPatients = await db!.select().from(patients).limit(1);
    if (existingPatients.length > 0) return;

    const riskDistribution: RiskLevel[] = [
      "low",
      "low",
      "low",
      "medium",
      "medium",
      "high",
      "critical",
      "low",
      "medium",
      "low",
      "high",
      "low",
    ];

    for (let i = 0; i < 12; i++) {
      const id = randomUUID();
      const riskLevel = riskDistribution[i];
      const vitals = generateRandomVitals(riskLevel);
      const history = generateVitalsHistory(riskLevel, 24);
      const { score } = calculateRiskScore(vitals, history);

      const admissionDate = new Date();
      admissionDate.setDate(admissionDate.getDate() - Math.floor(Math.random() * 7 + 1));

      const patient: Patient = {
        id,
        name: patientNames[i],
        age: 45 + Math.floor(Math.random() * 40),
        gender: Math.random() > 0.5 ? "male" : "female",
        roomNumber: `${Math.floor(Math.random() * 4 + 1)}${String(Math.floor(Math.random() * 20 + 1)).padStart(2, "0")}`,
        ward: wards[Math.floor(Math.random() * wards.length)],
        admissionDate: admissionDate.toISOString(),
        diagnosis: diagnoses[i],
        riskLevel,
        riskScore: score,
        currentVitals: vitals,
        vitalsHistory: history,
      };

      await db!.insert(patients).values(patient as any);

      if (riskLevel === "critical" || riskLevel === "high") {
        await this.createAlertForPatient(patient);
      }
    }
  }

  private async createAlertForPatient(patient: Patient) {
    const abnormalVitals = getAbnormalVitals(patient.currentVitals);
    if (abnormalVitals.length === 0) return;

    const alertId = randomUUID();
    const alert: Alert = {
      id: alertId,
      patientId: patient.id,
      patientName: patient.name,
      roomNumber: patient.roomNumber,
      type: patient.riskLevel === "critical" ? "Critical Deterioration" : "Risk Elevated",
      message:
        patient.riskLevel === "critical"
          ? `Critical vital sign abnormalities detected. Immediate attention required.`
          : `Elevated risk detected. Multiple vital signs outside normal range.`,
      severity: patient.riskLevel === "critical" ? "critical" : "warning",
      triggeredVitals: abnormalVitals,
      timestamp: new Date().toISOString(),
      status: "active",
    };

    await db!.insert(alerts).values(alert as any);
    this.broadcast("alert", alert);

    // Send SMS notification for critical patients
    if (patient.riskLevel === "critical") {
      this.sendCriticalPatientSMS(patient);
    }
  }

  private async sendCriticalPatientSMS(patient: Patient) {
    try {
      // Dynamic import to avoid circular dependency
      const { sendEmergencySMS, isTwilioConfigured } = await import("./twilio-service");

      if (!isTwilioConfigured()) {
        console.log(`📱 [SMS Demo] Critical alert for ${patient.name} (Room ${patient.roomNumber})`);
        console.log(`   Would send SMS: Patient ${patient.name} is CRITICAL!`);
        console.log(`   Vitals - HR: ${patient.currentVitals.heartRate}, SpO2: ${patient.currentVitals.oxygenSaturation}%`);
        return;
      }

      // Get configured phone number from environment
      const doctorPhone = process.env.EMERGENCY_DOCTOR_PHONE || process.env.TWILIO_TO_NUMBER;

      if (!doctorPhone) {
        console.warn("⚠️ No doctor phone configured for critical alerts");
        return;
      }

      const emergencyData = {
        patientName: patient.name,
        roomNumber: patient.roomNumber,
        emergencyType: "Critical Deterioration" as const,
        severity: "critical" as const,
        vitals: {
          heartRate: patient.currentVitals.heartRate,
          spo2: patient.currentVitals.oxygenSaturation,
          bloodPressure: `${patient.currentVitals.bloodPressureSystolic}/${patient.currentVitals.bloodPressureDiastolic}`,
          temperature: patient.currentVitals.temperature,
        },
      };

      const result = await sendEmergencySMS(doctorPhone, emergencyData);

      if (result.success) {
        console.log(`✅ Critical patient SMS sent for ${patient.name} to ${doctorPhone}`);
      } else {
        console.error(`❌ Failed to send critical SMS: ${result.error}`);
      }
    } catch (error) {
      console.error("Error sending critical patient SMS:", error);
    }
  }

  private startSimulation() {
    setInterval(async () => {
      try {
        const allPatients = await this.getPatients();

        for (const patient of allPatients) {
          const newVitals = generateRandomVitals(patient.riskLevel as RiskLevel);
          const updatedHistory = [
            ...((patient.vitalsHistory as VitalSigns[]) || []),
            newVitals,
          ].slice(-24);
          const { level, score } = calculateRiskScore(newVitals, updatedHistory);
          const previousLevel = patient.riskLevel;

          await db!
            .update(patients)
            .set({
              currentVitals: newVitals,
              vitalsHistory: updatedHistory,
              riskLevel: level,
              riskScore: score,
            })
            .where(eq(patients.id, patient.id));

          if (
            (level === "critical" || level === "high") &&
            previousLevel !== "critical" &&
            previousLevel !== "high"
          ) {
            await this.createAlertForPatient({
              ...patient,
              currentVitals: newVitals,
              riskLevel: level,
            });
          }

          if (Math.random() < 0.1) {
            this.broadcast("patient_update", {
              ...patient,
              currentVitals: newVitals,
              riskLevel: level,
              riskScore: score,
            });
          }
        }
      } catch (error) {
        console.error("Simulation error:", error);
      }
    }, 500); // Update vitals every 0.5 seconds for live monitoring
  }

  async getPatients(): Promise<Patient[]> {
    return await db!.select().from(patients);
  }

  async getPatient(id: string): Promise<Patient | undefined> {
    const [patient] = await db!.select().from(patients).where(eq(patients.id, id));
    return patient;
  }

  async getAlerts(): Promise<Alert[]> {
    return await db!.select().from(alerts).orderBy(desc(alerts.timestamp));
  }

  async getWardSummary(): Promise<WardSummary> {
    const allPatients = await this.getPatients();
    const allAlerts = await this.getAlerts();

    return {
      totalPatients: allPatients.length,
      lowRisk: allPatients.filter((p) => p.riskLevel === "low").length,
      mediumRisk: allPatients.filter((p) => p.riskLevel === "medium").length,
      highRisk: allPatients.filter((p) => p.riskLevel === "high").length,
      criticalRisk: allPatients.filter((p) => p.riskLevel === "critical").length,
      activeAlerts: allAlerts.filter((a) => a.status === "active").length,
    };
  }

  async acknowledgeAlert(alertId: string): Promise<Alert | undefined> {
    const [alert] = await db!
      .update(alerts)
      .set({ status: "acknowledged" })
      .where(eq(alerts.id, alertId))
      .returning();

    if (alert) {
      this.broadcast("alert_update", alert);
    }
    return alert;
  }

  async updatePatientVitals(patientId: string, vitals: VitalSigns): Promise<Patient | undefined> {
    const patient = await this.getPatient(patientId);
    if (patient) {
      const { level, score } = calculateRiskScore(
        vitals,
        (patient.vitalsHistory as VitalSigns[]) || []
      );
      const updatedHistory = [...((patient.vitalsHistory as VitalSigns[]) || []), vitals].slice(
        -24
      );

      const [updatedPatient] = await db!
        .update(patients)
        .set({
          currentVitals: vitals,
          riskLevel: level,
          riskScore: score,
          vitalsHistory: updatedHistory,
        })
        .where(eq(patients.id, patientId))
        .returning();

      this.broadcast("patient_update", updatedPatient);
      return updatedPatient;
    }
    return undefined;
  }

  async createPatient(insertPatient: InsertPatient): Promise<Patient> {
    const id = randomUUID();
    const patient: Patient = {
      ...insertPatient,
      id,
      riskLevel: "low",
      riskScore: 0,
      currentVitals: generateRandomVitals("low"),
      vitalsHistory: [],
    };
    await db!.insert(patients).values(patient as any);
    this.broadcast("patient_update", patient);
    return patient;
  }

  async getMedications(patientId: string): Promise<Medication[]> {
    return await db!.select().from(medications).where(eq(medications.patientId, patientId));
  }

  async addMedication(insertMedication: InsertMedication): Promise<Medication> {
    const id = randomUUID();
    const [medication] = await db!
      .insert(medications)
      .values({ ...insertMedication, id })
      .returning();
    return medication;
  }

  async getMedicationLogs(patientId: string): Promise<MedicationLog[]> {
    return await db!
      .select()
      .from(medicationLogs)
      .where(eq(medicationLogs.patientId, patientId))
      .orderBy(desc(medicationLogs.takenAt));
  }

  async logMedication(insertLog: InsertMedicationLog): Promise<MedicationLog> {
    const id = randomUUID();
    const [log] = await db!
      .insert(medicationLogs)
      .values({ ...insertLog, id })
      .returning();
    return log;
  }

  async getPrescriptions(patientId: string): Promise<Prescription[]> {
    return await db!.select().from(prescriptions).where(eq(prescriptions.patientId, patientId));
  }

  async addPrescription(insertPrescription: InsertPrescription): Promise<Prescription> {
    const id = randomUUID();
    const [prescription] = await db!
      .insert(prescriptions)
      .values({ ...insertPrescription, id })
      .returning();
    return prescription;
  }

  async getPatientReports(patientId: string): Promise<PatientReport[]> {
    return await db!
      .select()
      .from(patientReports)
      .where(eq(patientReports.patientId, patientId))
      .orderBy(desc(patientReports.uploadedAt));
  }

  async addPatientReport(insertReport: InsertPatientReport): Promise<PatientReport> {
    const id = randomUUID();
    const [report] = await db!
      .insert(patientReports)
      .values({ ...insertReport, id })
      .returning();
    return report;
  }

  async getDailyChecks(patientId: string): Promise<DailyCheck[]> {
    return await db!
      .select()
      .from(dailyChecks)
      .where(eq(dailyChecks.patientId, patientId))
      .orderBy(desc(dailyChecks.checkTime));
  }

  async addDailyCheck(insertCheck: InsertDailyCheck): Promise<DailyCheck> {
    const id = randomUUID();
    const [check] = await db!
      .insert(dailyChecks)
      .values({ ...insertCheck, id })
      .returning();
    return check;
  }

  async markPatientNormal(patientId: string): Promise<Patient | undefined> {
    const patient = await this.getPatient(patientId);
    if (patient) {
      const [updatedPatient] = await db!
        .update(patients)
        .set({ riskLevel: "low", riskScore: 0 })
        .where(eq(patients.id, patientId))
        .returning();

      await db!.update(alerts).set({ status: "resolved" }).where(eq(alerts.patientId, patientId));

      this.broadcast("patient_update", updatedPatient);
      return updatedPatient;
    }
    return undefined;
  }

  async markPatientCritical(patientId: string): Promise<Patient | undefined> {
    const patient = await this.getPatient(patientId);
    if (patient) {
      const [updatedPatient] = await db!
        .update(patients)
        .set({ riskLevel: "critical", riskScore: 100 })
        .where(eq(patients.id, patientId))
        .returning();

      await this.createAlertForPatient(updatedPatient);
      this.broadcast("patient_update", updatedPatient);
      return updatedPatient;
    }
    return undefined;
  }

  async markPatientHighRisk(patientId: string): Promise<Patient | undefined> {
    const patient = await this.getPatient(patientId);
    if (patient) {
      const [updatedPatient] = await db!
        .update(patients)
        .set({ riskLevel: "high", riskScore: 75 })
        .where(eq(patients.id, patientId))
        .returning();

      await this.createAlertForPatient(updatedPatient);
      this.broadcast("patient_update", updatedPatient);
      return updatedPatient;
    }
    return undefined;
  }

  async getVitalAnnotations(patientId: string): Promise<VitalAnnotation[]> {
    return await db!
      .select()
      .from(vitalAnnotations)
      .where(eq(vitalAnnotations.patientId, patientId))
      .orderBy(desc(vitalAnnotations.createdAt));
  }

  async addVitalAnnotation(insertAnnotation: InsertVitalAnnotation): Promise<VitalAnnotation> {
    const id = randomUUID();
    const [annotation] = await db!
      .insert(vitalAnnotations)
      .values({ ...insertAnnotation, id })
      .returning();
    return annotation;
  }

  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db!.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserById(id: number): Promise<User | undefined> {
    return this.getUser(id);
  }

  async getUsers(): Promise<User[]> {
    return await db!.select().from(users);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db!.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const userData = {
      ...insertUser,
      twoFactorBackupCodes: insertUser.twoFactorBackupCodes
        ? (Array.from(insertUser.twoFactorBackupCodes) as string[])
        : null,
      twoFactorBackupCodesUsed: insertUser.twoFactorBackupCodesUsed
        ? (Array.from(insertUser.twoFactorBackupCodesUsed) as string[])
        : null,
    };
    const [user] = await db!.insert(users).values(userData).returning();
    return user;
  }

  async updateUser(id: number, updates: Partial<User>): Promise<User | undefined> {
    const updateData = {
      ...updates,
      twoFactorBackupCodes: updates.twoFactorBackupCodes
        ? (Array.from(updates.twoFactorBackupCodes) as string[])
        : undefined,
      twoFactorBackupCodesUsed: updates.twoFactorBackupCodesUsed
        ? (Array.from(updates.twoFactorBackupCodesUsed) as string[])
        : undefined,
    };
    const [user] = await db!.update(users).set(updateData).where(eq(users.id, id)).returning();
    return user;
  }

  async verifyPassword(user: User, password: string): Promise<boolean> {
    const scryptAsync = promisify(scrypt);
    const [hashed, salt] = user.password.split(".");
    const hashedBuf = Buffer.from(hashed, "hex");
    const suppliedBuf = (await scryptAsync(password, salt, 64)) as Buffer;
    return timingSafeEqual(hashedBuf, suppliedBuf);
  }

  async getAssignments(userId: number): Promise<Assignment[]> {
    return await db!.select().from(assignments).where(eq(assignments.userId, userId));
  }

  async assignPatient(insertAssignment: InsertAssignment): Promise<Assignment> {
    const id = randomUUID();
    const [assignment] = await db!
      .insert(assignments)
      .values({ ...insertAssignment, id })
      .returning();
    return assignment;
  }

  async getDevices(): Promise<Device[]> {
    return await db!.select().from(devices);
  }

  async addDevice(insertDevice: InsertDevice): Promise<Device> {
    const id = randomUUID();
    const [device] = await db!
      .insert(devices)
      .values({ ...insertDevice, id })
      .returning();
    return device;
  }

  async updateDeviceStatus(id: string, status: string): Promise<Device | undefined> {
    const [device] = await db!
      .update(devices)
      .set({ status })
      .where(eq(devices.id, id))
      .returning();
    return device;
  }

  async getMessages(userId: number): Promise<Message[]> {
    // Simple query for now, can be optimized
    // Note: Drizzle ORM query builder might need complex OR condition
    // For simplicity, fetching all messages involving the user
    // In a real app, we would use a more specific query
    const allMessages = await db!.select().from(messages);
    return allMessages
      .filter((m) => m.receiverId === userId || m.senderId === userId)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }

  async sendMessage(insertMessage: InsertMessage): Promise<Message> {
    const id = randomUUID();
    const [message] = await db!
      .insert(messages)
      .values({ ...insertMessage, id })
      .returning();
    return message;
  }
}

export const storage = process.env.DATABASE_URL ? new DatabaseStorage() : new MemStorage();
