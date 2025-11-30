import type { Patient, Alert, WardSummary, VitalSigns, RiskLevel } from "@shared/schema";
import { vitalRanges } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getPatients(): Promise<Patient[]>;
  getPatient(id: string): Promise<Patient | undefined>;
  getAlerts(): Promise<Alert[]>;
  getWardSummary(): Promise<WardSummary>;
  acknowledgeAlert(alertId: string): Promise<Alert | undefined>;
  updatePatientVitals(patientId: string, vitals: VitalSigns): Promise<Patient | undefined>;
}

function generateRandomVitals(riskLevel: RiskLevel = "low"): VitalSigns {
  const now = new Date().toISOString();
  
  let heartRate: number, systolic: number, diastolic: number, spo2: number, temp: number, respRate: number;
  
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

function calculateRiskScore(vitals: VitalSigns): { level: RiskLevel; score: number } {
  let score = 0;
  let abnormalCount = 0;

  if (vitals.heartRate < vitalRanges.heartRate.min || vitals.heartRate > vitalRanges.heartRate.max) {
    const deviation = vitals.heartRate < vitalRanges.heartRate.min 
      ? (vitalRanges.heartRate.min - vitals.heartRate) / 10
      : (vitals.heartRate - vitalRanges.heartRate.max) / 10;
    score += Math.min(25, deviation * 8);
    abnormalCount++;
  }

  if (vitals.bloodPressureSystolic < vitalRanges.bloodPressureSystolic.min || 
      vitals.bloodPressureSystolic > vitalRanges.bloodPressureSystolic.max) {
    const deviation = vitals.bloodPressureSystolic < vitalRanges.bloodPressureSystolic.min
      ? (vitalRanges.bloodPressureSystolic.min - vitals.bloodPressureSystolic) / 10
      : (vitals.bloodPressureSystolic - vitalRanges.bloodPressureSystolic.max) / 10;
    score += Math.min(20, deviation * 5);
    abnormalCount++;
  }

  if (vitals.oxygenSaturation < vitalRanges.oxygenSaturation.min) {
    const deviation = vitalRanges.oxygenSaturation.min - vitals.oxygenSaturation;
    score += Math.min(30, deviation * 6);
    abnormalCount++;
  }

  if (vitals.temperature < vitalRanges.temperature.min || 
      vitals.temperature > vitalRanges.temperature.max) {
    const deviation = vitals.temperature < vitalRanges.temperature.min
      ? (vitalRanges.temperature.min - vitals.temperature) * 10
      : (vitals.temperature - vitalRanges.temperature.max) * 10;
    score += Math.min(15, deviation * 5);
    abnormalCount++;
  }

  if (vitals.respiratoryRate < vitalRanges.respiratoryRate.min || 
      vitals.respiratoryRate > vitalRanges.respiratoryRate.max) {
    const deviation = vitals.respiratoryRate < vitalRanges.respiratoryRate.min
      ? (vitalRanges.respiratoryRate.min - vitals.respiratoryRate)
      : (vitals.respiratoryRate - vitalRanges.respiratoryRate.max);
    score += Math.min(20, deviation * 3);
    abnormalCount++;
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
  
  if (vitals.heartRate < vitalRanges.heartRate.min || vitals.heartRate > vitalRanges.heartRate.max) {
    abnormal.push("Heart Rate");
  }
  if (vitals.bloodPressureSystolic < vitalRanges.bloodPressureSystolic.min || 
      vitals.bloodPressureSystolic > vitalRanges.bloodPressureSystolic.max ||
      vitals.bloodPressureDiastolic < vitalRanges.bloodPressureDiastolic.min ||
      vitals.bloodPressureDiastolic > vitalRanges.bloodPressureDiastolic.max) {
    abnormal.push("Blood Pressure");
  }
  if (vitals.oxygenSaturation < vitalRanges.oxygenSaturation.min) {
    abnormal.push("SpO2");
  }
  if (vitals.temperature < vitalRanges.temperature.min || 
      vitals.temperature > vitalRanges.temperature.max) {
    abnormal.push("Temperature");
  }
  if (vitals.respiratoryRate < vitalRanges.respiratoryRate.min || 
      vitals.respiratoryRate > vitalRanges.respiratoryRate.max) {
    abnormal.push("Respiratory Rate");
  }
  
  return abnormal;
}

const patientNames = [
  "John Smith", "Sarah Johnson", "Michael Brown", "Emily Davis", "Robert Wilson",
  "Jennifer Martinez", "William Anderson", "Elizabeth Taylor", "James Thomas", "Maria Garcia",
  "David Lee", "Linda White"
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
  "Post-Operative Monitoring"
];

const wards = ["ICU", "CCU", "General Ward A", "General Ward B", "Surgical Ward", "Emergency"];

export class MemStorage implements IStorage {
  private patients: Map<string, Patient>;
  private alerts: Map<string, Alert>;

  constructor() {
    this.patients = new Map();
    this.alerts = new Map();
    this.initializeData();
    this.startSimulation();
  }

  private initializeData() {
    const riskDistribution: RiskLevel[] = ["low", "low", "low", "medium", "medium", "high", "critical", "low", "medium", "low", "high", "low"];
    
    for (let i = 0; i < 12; i++) {
      const id = randomUUID();
      const riskLevel = riskDistribution[i];
      const vitals = generateRandomVitals(riskLevel);
      const history = generateVitalsHistory(riskLevel, 24);
      const { score } = calculateRiskScore(vitals);
      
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
      message: patient.riskLevel === "critical" 
        ? `Critical vital sign abnormalities detected. Immediate attention required.`
        : `Elevated risk detected. Multiple vital signs outside normal range.`,
      severity: patient.riskLevel === "critical" ? "critical" : "warning",
      triggeredVitals: abnormalVitals,
      timestamp: new Date().toISOString(),
      status: "active",
    };

    this.alerts.set(alertId, alert);
  }

  private startSimulation() {
    setInterval(() => {
      this.patients.forEach((patient, id) => {
        const newVitals = generateRandomVitals(patient.riskLevel);
        const { level, score } = calculateRiskScore(newVitals);
        
        const updatedHistory = [...(patient.vitalsHistory || []), newVitals].slice(-24);
        
        const previousLevel = patient.riskLevel;
        
        patient.currentVitals = newVitals;
        patient.vitalsHistory = updatedHistory;
        patient.riskLevel = level;
        patient.riskScore = score;
        
        this.patients.set(id, patient);

        if ((level === "critical" || level === "high") && 
            (previousLevel !== "critical" && previousLevel !== "high")) {
          this.createAlertForPatient(patient);
        }
      });
    }, 10000);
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
      lowRisk: patients.filter(p => p.riskLevel === "low").length,
      mediumRisk: patients.filter(p => p.riskLevel === "medium").length,
      highRisk: patients.filter(p => p.riskLevel === "high").length,
      criticalRisk: patients.filter(p => p.riskLevel === "critical").length,
      activeAlerts: alerts.filter(a => a.status === "active").length,
    };
  }

  async acknowledgeAlert(alertId: string): Promise<Alert | undefined> {
    const alert = this.alerts.get(alertId);
    if (alert) {
      alert.status = "acknowledged";
      this.alerts.set(alertId, alert);
    }
    return alert;
  }

  async updatePatientVitals(patientId: string, vitals: VitalSigns): Promise<Patient | undefined> {
    const patient = this.patients.get(patientId);
    if (patient) {
      const { level, score } = calculateRiskScore(vitals);
      patient.currentVitals = vitals;
      patient.riskLevel = level;
      patient.riskScore = score;
      patient.vitalsHistory = [...(patient.vitalsHistory || []), vitals].slice(-24);
      this.patients.set(patientId, patient);
    }
    return patient;
  }
}

export const storage = new MemStorage();
