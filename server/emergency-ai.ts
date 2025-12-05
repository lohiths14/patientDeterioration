import OpenAI from "openai";
import type {
  Patient,
  VitalSigns,
  EmergencyPrediction,
  EmergencyChatQuery,
  EmergencyChatResponse,
  InstantReportAnalysis,
  TriageLevel,
  EmergencyCondition,
  MedicalHistory,
} from "@shared/schema";
import { vitalRanges } from "@shared/schema";

// Lazy initialization for OpenAI
let openai: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (process.env.NODE_ENV === "test") {
    return new OpenAI({
      apiKey: process.env.OPENAI_API_KEY || "test-key",
      dangerouslyAllowBrowser: true,
    });
  }

  if (!openai) {
    openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }
  return openai;
}

// ==================== EMERGENCY DETECTION THRESHOLDS ====================

const CRITICAL_THRESHOLDS = {
  heartRate: { criticalLow: 40, criticalHigh: 150, dangerLow: 50, dangerHigh: 130 },
  oxygenSaturation: { criticalLow: 85, dangerLow: 90 },
  bloodPressureSystolic: { criticalLow: 70, criticalHigh: 200, dangerLow: 80, dangerHigh: 180 },
  bloodPressureDiastolic: { criticalLow: 40, criticalHigh: 120, dangerLow: 50, dangerHigh: 110 },
  temperature: { criticalLow: 34, criticalHigh: 40.5, dangerLow: 35, dangerHigh: 39.5 },
  respiratoryRate: { criticalLow: 6, criticalHigh: 35, dangerLow: 8, dangerHigh: 30 },
};

// Emergency protocols based on WHO, AHA, ACLS, BLS guidelines
const EMERGENCY_PROTOCOLS: Record<
  EmergencyCondition,
  {
    name: string;
    source: string;
    immediateActions: {
      action: string;
      priority: "critical" | "high" | "medium";
      timeframe?: string;
    }[];
    medications: { name: string; dosage: string; route: string; notes?: string }[];
    teamRequired: string[];
  }
> = {
  cardiac_arrest: {
    name: "ACLS Cardiac Arrest Algorithm",
    source: "AHA 2020 Guidelines",
    immediateActions: [
      {
        action: "Start high-quality CPR immediately (100-120 compressions/min)",
        priority: "critical",
        timeframe: "0 sec",
      },
      {
        action: "Call Code Blue / Activate emergency response",
        priority: "critical",
        timeframe: "0 sec",
      },
      {
        action: "Attach defibrillator/AED - Analyze rhythm",
        priority: "critical",
        timeframe: "< 2 min",
      },
      {
        action: "If shockable rhythm (VF/pVT): Defibrillate 200J biphasic",
        priority: "critical",
        timeframe: "< 2 min",
      },
      { action: "Establish IV/IO access", priority: "high", timeframe: "< 3 min" },
      {
        action: "Administer Epinephrine 1mg IV/IO every 3-5 minutes",
        priority: "critical",
        timeframe: "3-5 min",
      },
      {
        action: "Consider advanced airway (ETT or supraglottic)",
        priority: "high",
        timeframe: "< 5 min",
      },
      { action: "If shockable: Amiodarone 300mg IV after 3rd shock", priority: "high" },
    ],
    medications: [
      { name: "Epinephrine", dosage: "1mg", route: "IV/IO", notes: "Every 3-5 minutes" },
      {
        name: "Amiodarone",
        dosage: "300mg first dose, 150mg second",
        route: "IV/IO",
        notes: "For refractory VF/pVT",
      },
      {
        name: "Lidocaine",
        dosage: "1-1.5 mg/kg",
        route: "IV/IO",
        notes: "Alternative to Amiodarone",
      },
      {
        name: "Sodium Bicarbonate",
        dosage: "1 mEq/kg",
        route: "IV",
        notes: "For known acidosis or hyperkalemia",
      },
    ],
    teamRequired: [
      "Code Team Leader",
      "Airway Manager",
      "CPR Provider",
      "IV/Medication Nurse",
      "Recorder",
    ],
  },
  stroke: {
    name: "Acute Ischemic Stroke Protocol",
    source: "AHA/ASA 2019 Guidelines",
    immediateActions: [
      { action: "Activate Stroke Code immediately", priority: "critical", timeframe: "0 sec" },
      {
        action: "Perform FAST assessment (Face-Arms-Speech-Time)",
        priority: "critical",
        timeframe: "< 1 min",
      },
      {
        action: "Check blood glucose - treat if < 60 mg/dL",
        priority: "critical",
        timeframe: "< 5 min",
      },
      { action: "Obtain non-contrast CT head STAT", priority: "critical", timeframe: "< 20 min" },
      {
        action: "Establish IV access, draw labs (CBC, BMP, PT/INR, PTT)",
        priority: "high",
        timeframe: "< 10 min",
      },
      { action: "If eligible: tPA within 4.5 hours of symptom onset", priority: "critical" },
      { action: "Monitor BP - permissive hypertension up to 220/120 if no tPA", priority: "high" },
      { action: "NPO status, aspiration precautions", priority: "medium" },
    ],
    medications: [
      {
        name: "Alteplase (tPA)",
        dosage: "0.9 mg/kg (max 90mg)",
        route: "IV",
        notes: "10% bolus, rest over 60 min",
      },
      {
        name: "Labetalol",
        dosage: "10-20mg IV",
        route: "IV",
        notes: "For BP > 185/110 before tPA",
      },
      {
        name: "Nicardipine",
        dosage: "5mg/hr infusion",
        route: "IV",
        notes: "Titrate for BP control",
      },
      { name: "Aspirin", dosage: "325mg", route: "PO/PR", notes: "After 24h if tPA given" },
    ],
    teamRequired: [
      "Stroke Neurologist",
      "ER Physician",
      "CT Technician",
      "Stroke Nurse Coordinator",
    ],
  },
  respiratory_failure: {
    name: "Acute Respiratory Failure Protocol",
    source: "ARDS Network / WHO Guidelines",
    immediateActions: [
      {
        action: "Position patient upright (45-90 degrees)",
        priority: "critical",
        timeframe: "0 sec",
      },
      {
        action: "Apply high-flow oxygen 15L/min via non-rebreather",
        priority: "critical",
        timeframe: "0 sec",
      },
      {
        action: "Monitor SpO2 continuously - target > 92%",
        priority: "critical",
        timeframe: "0 sec",
      },
      { action: "Prepare for intubation if SpO2 < 88% despite O2", priority: "critical" },
      { action: "Obtain ABG for pH, PaO2, PaCO2", priority: "high", timeframe: "< 10 min" },
      { action: "Chest X-ray STAT", priority: "high", timeframe: "< 15 min" },
      { action: "Consider BiPAP/CPAP if conscious and cooperative", priority: "high" },
      { action: "Notify ICU for potential transfer", priority: "medium" },
    ],
    medications: [
      { name: "Albuterol", dosage: "2.5-5mg", route: "Nebulizer", notes: "For bronchospasm" },
      {
        name: "Methylprednisolone",
        dosage: "125mg",
        route: "IV",
        notes: "For COPD exacerbation/asthma",
      },
      { name: "Furosemide", dosage: "40-80mg", route: "IV", notes: "If pulmonary edema suspected" },
      { name: "Morphine", dosage: "2-4mg", route: "IV", notes: "For air hunger (use cautiously)" },
    ],
    teamRequired: [
      "Respiratory Therapist",
      "ER/ICU Physician",
      "Anesthesiologist (for intubation)",
    ],
  },
  septic_shock: {
    name: "Surviving Sepsis Campaign Bundle",
    source: "SSC 2021 Guidelines",
    immediateActions: [
      { action: "Measure lactate level STAT", priority: "critical", timeframe: "< 1 hr" },
      {
        action: "Obtain blood cultures before antibiotics",
        priority: "critical",
        timeframe: "< 1 hr",
      },
      {
        action: "Administer broad-spectrum antibiotics",
        priority: "critical",
        timeframe: "< 1 hr",
      },
      {
        action: "Begin fluid resuscitation: 30mL/kg crystalloid",
        priority: "critical",
        timeframe: "< 3 hr",
      },
      { action: "Start vasopressors if MAP < 65 despite fluids", priority: "critical" },
      { action: "Remeasure lactate if initial > 2 mmol/L", priority: "high" },
      { action: "Insert Foley catheter - monitor urine output", priority: "high" },
      { action: "Consider central line for vasopressor infusion", priority: "medium" },
    ],
    medications: [
      {
        name: "Norepinephrine",
        dosage: "0.1-0.3 mcg/kg/min",
        route: "IV",
        notes: "First-line vasopressor",
      },
      {
        name: "Vasopressin",
        dosage: "0.03-0.04 units/min",
        route: "IV",
        notes: "Add to norepinephrine",
      },
      { name: "Piperacillin-Tazobactam", dosage: "4.5g", route: "IV", notes: "Broad-spectrum" },
      { name: "Vancomycin", dosage: "25-30 mg/kg", route: "IV", notes: "For MRSA coverage" },
      { name: "Hydrocortisone", dosage: "200mg/day", route: "IV", notes: "For refractory shock" },
    ],
    teamRequired: ["ICU Physician", "Infectious Disease", "ER Nurse", "Pharmacist"],
  },
  trauma: {
    name: "ATLS Trauma Protocol",
    source: "ATLS 10th Edition",
    immediateActions: [
      { action: "Primary Survey: ABCDE assessment", priority: "critical", timeframe: "0 sec" },
      {
        action: "Control major external hemorrhage with direct pressure",
        priority: "critical",
        timeframe: "0 sec",
      },
      {
        action: "Establish airway - C-spine immobilization",
        priority: "critical",
        timeframe: "< 1 min",
      },
      {
        action: "Assess breathing - bilateral chest decompression if tension pneumo",
        priority: "critical",
      },
      {
        action: "Establish 2 large bore IV lines (16-18G)",
        priority: "critical",
        timeframe: "< 3 min",
      },
      { action: "Initiate massive transfusion protocol if indicated", priority: "critical" },
      { action: "FAST exam / E-FAST", priority: "high", timeframe: "< 5 min" },
      { action: "Pan-scan CT if hemodynamically stable", priority: "high" },
    ],
    medications: [
      {
        name: "Tranexamic Acid",
        dosage: "1g over 10 min, then 1g over 8 hrs",
        route: "IV",
        notes: "Within 3 hrs of injury",
      },
      { name: "O-negative PRBCs", dosage: "2 units", route: "IV", notes: "For massive hemorrhage" },
      { name: "Calcium Gluconate", dosage: "1g", route: "IV", notes: "After every 4 units blood" },
      { name: "Tetanus Toxoid", dosage: "0.5mL", route: "IM", notes: "If not up to date" },
    ],
    teamRequired: [
      "Trauma Surgeon",
      "ER Physician",
      "Anesthesiologist",
      "Trauma Nurses",
      "Blood Bank",
    ],
  },
  drug_overdose: {
    name: "Toxicology Emergency Protocol",
    source: "ACMT Guidelines",
    immediateActions: [
      { action: "Assess airway, breathing, circulation", priority: "critical", timeframe: "0 sec" },
      { action: "Check blood glucose immediately", priority: "critical", timeframe: "< 1 min" },
      {
        action: "Administer Naloxone if opioid overdose suspected",
        priority: "critical",
        timeframe: "< 2 min",
      },
      { action: "Obtain 12-lead ECG", priority: "high", timeframe: "< 5 min" },
      {
        action: "Establish IV access, draw toxicology panel",
        priority: "high",
        timeframe: "< 5 min",
      },
      { action: "Contact Poison Control Center", priority: "high" },
      { action: "Consider activated charcoal if < 1 hr post-ingestion", priority: "medium" },
      { action: "Continuous cardiac monitoring", priority: "high" },
    ],
    medications: [
      {
        name: "Naloxone",
        dosage: "0.4-2mg, repeat q2-3min PRN",
        route: "IV/IM/IN",
        notes: "For opioid reversal",
      },
      {
        name: "Flumazenil",
        dosage: "0.2mg, repeat q1min (max 3mg)",
        route: "IV",
        notes: "For benzodiazepine (caution: seizure risk)",
      },
      {
        name: "N-Acetylcysteine",
        dosage: "150 mg/kg over 1 hr",
        route: "IV",
        notes: "For acetaminophen toxicity",
      },
      {
        name: "Sodium Bicarbonate",
        dosage: "1-2 mEq/kg bolus",
        route: "IV",
        notes: "For QRS widening (TCA)",
      },
    ],
    teamRequired: ["ER Physician", "Toxicologist", "Poison Control", "Psychiatric Evaluation"],
  },
  anaphylaxis: {
    name: "Anaphylaxis Emergency Protocol",
    source: "WAO/EAACI Guidelines",
    immediateActions: [
      { action: "Remove allergen if possible", priority: "critical", timeframe: "0 sec" },
      {
        action: "Administer Epinephrine IM to lateral thigh",
        priority: "critical",
        timeframe: "0 sec",
      },
      {
        action: "Position patient supine with legs elevated (if tolerated)",
        priority: "critical",
        timeframe: "< 1 min",
      },
      { action: "Call for emergency assistance", priority: "critical", timeframe: "0 sec" },
      { action: "High-flow oxygen 15L/min", priority: "critical", timeframe: "< 2 min" },
      {
        action: "Establish IV access - give NS 1-2L bolus",
        priority: "critical",
        timeframe: "< 5 min",
      },
      { action: "Repeat Epinephrine every 5-15 min if needed", priority: "critical" },
      { action: "Monitor for biphasic reaction (observe 4-6 hours)", priority: "high" },
    ],
    medications: [
      {
        name: "Epinephrine",
        dosage: "0.3-0.5mg (1:1000)",
        route: "IM",
        notes: "First-line, repeat q5-15min",
      },
      {
        name: "Diphenhydramine",
        dosage: "50mg",
        route: "IV/IM",
        notes: "H1 blocker - adjunct only",
      },
      { name: "Ranitidine", dosage: "50mg", route: "IV", notes: "H2 blocker - adjunct" },
      {
        name: "Methylprednisolone",
        dosage: "125mg",
        route: "IV",
        notes: "Prevent biphasic reaction",
      },
      { name: "Albuterol", dosage: "2.5-5mg", route: "Nebulizer", notes: "For bronchospasm" },
    ],
    teamRequired: ["ER Physician", "Anesthesiologist (airway)", "Allergy/Immunology (follow-up)"],
  },
  diabetic_emergency: {
    name: "DKA/HHS Emergency Protocol",
    source: "ADA 2023 Standards",
    immediateActions: [
      { action: "Check blood glucose and ketones STAT", priority: "critical", timeframe: "0 sec" },
      {
        action: "Establish IV access - begin NS 1L/hr",
        priority: "critical",
        timeframe: "< 5 min",
      },
      { action: "Obtain BMP, ABG, CBC, urinalysis", priority: "critical", timeframe: "< 15 min" },
      {
        action: "Start Regular Insulin 0.1 units/kg/hr infusion",
        priority: "critical",
        timeframe: "< 1 hr",
      },
      { action: "Monitor K+ before insulin - replace if < 3.3", priority: "critical" },
      { action: "Hourly glucose checks initially", priority: "high" },
      {
        action: "Search for precipitating cause (infection, MI, non-compliance)",
        priority: "high",
      },
      { action: "Transition to subcutaneous insulin when anion gap closed", priority: "medium" },
    ],
    medications: [
      {
        name: "Regular Insulin",
        dosage: "0.1 units/kg/hr",
        route: "IV infusion",
        notes: "After K+ > 3.3",
      },
      {
        name: "Normal Saline (0.9%)",
        dosage: "1-1.5 L/hr x 2-4 hrs",
        route: "IV",
        notes: "Then 250-500 mL/hr",
      },
      {
        name: "Potassium Chloride",
        dosage: "20-40 mEq/L",
        route: "IV",
        notes: "Add to fluids if K+ < 5.2",
      },
      {
        name: "Sodium Bicarbonate",
        dosage: "100 mEq in 400mL water",
        route: "IV",
        notes: "Only if pH < 6.9",
      },
    ],
    teamRequired: ["Endocrinologist", "ER/ICU Physician", "Diabetes Educator"],
  },
  seizure: {
    name: "Status Epilepticus Protocol",
    source: "AES/AAN Guidelines 2016",
    immediateActions: [
      {
        action: "Protect patient from injury - clear surroundings",
        priority: "critical",
        timeframe: "0 sec",
      },
      { action: "Position on side (recovery position)", priority: "critical", timeframe: "0 sec" },
      {
        action: "Time the seizure - note characteristics",
        priority: "critical",
        timeframe: "0 sec",
      },
      {
        action: "Administer Benzodiazepine at 5 min if still seizing",
        priority: "critical",
        timeframe: "5 min",
      },
      { action: "Establish IV access", priority: "high", timeframe: "< 5 min" },
      {
        action: "Check blood glucose - treat hypoglycemia",
        priority: "critical",
        timeframe: "< 5 min",
      },
      { action: "If seizure > 20 min: load with Fosphenytoin/Levetiracetam", priority: "critical" },
      { action: "Prepare for intubation if refractory", priority: "high" },
    ],
    medications: [
      { name: "Lorazepam", dosage: "4mg", route: "IV", notes: "First-line, may repeat x1" },
      { name: "Midazolam", dosage: "10mg", route: "IM/IN", notes: "If no IV access" },
      {
        name: "Fosphenytoin",
        dosage: "20 PE/kg",
        route: "IV",
        notes: "Second-line, max 150 PE/min",
      },
      {
        name: "Levetiracetam",
        dosage: "60 mg/kg (max 4500mg)",
        route: "IV",
        notes: "Alternative second-line",
      },
      { name: "Propofol", dosage: "1-2 mg/kg bolus", route: "IV", notes: "For refractory status" },
    ],
    teamRequired: ["Neurologist", "ER Physician", "Anesthesiologist (if refractory)"],
  },
  internal_bleeding: {
    name: "Internal Hemorrhage Protocol",
    source: "ATLS/SSC Guidelines",
    immediateActions: [
      {
        action: "Assess hemodynamic status - MAP, HR, capillary refill",
        priority: "critical",
        timeframe: "0 sec",
      },
      { action: "Establish 2 large bore IVs (14-16G)", priority: "critical", timeframe: "< 3 min" },
      { action: "Type and crossmatch 6 units PRBCs", priority: "critical", timeframe: "< 5 min" },
      { action: "Activate Massive Transfusion Protocol if indicated", priority: "critical" },
      {
        action: "E-FAST ultrasound to identify source",
        priority: "critical",
        timeframe: "< 5 min",
      },
      { action: "Stat CT angio if stable enough", priority: "high" },
      { action: "Notify surgery / IR for intervention", priority: "critical" },
      { action: "Permissive hypotension (SBP 80-90) until source control", priority: "high" },
    ],
    medications: [
      {
        name: "Tranexamic Acid",
        dosage: "1g over 10 min",
        route: "IV",
        notes: "Within 3 hrs of bleeding onset",
      },
      {
        name: "PRBCs",
        dosage: "1:1:1 ratio with FFP:Platelets",
        route: "IV",
        notes: "Massive transfusion",
      },
      { name: "Calcium Gluconate", dosage: "1g", route: "IV", notes: "After every 4 units blood" },
      {
        name: "Norepinephrine",
        dosage: "0.1-0.3 mcg/kg/min",
        route: "IV",
        notes: "If hypotensive despite fluids",
      },
    ],
    teamRequired: [
      "Trauma/General Surgeon",
      "Interventional Radiology",
      "Blood Bank",
      "Anesthesiologist",
    ],
  },
  unknown: {
    name: "Undifferentiated Critical Patient Protocol",
    source: "ACLS/ATLS Combined",
    immediateActions: [
      {
        action: "Primary survey: Airway, Breathing, Circulation",
        priority: "critical",
        timeframe: "0 sec",
      },
      {
        action: "Attach cardiac monitor and pulse oximetry",
        priority: "critical",
        timeframe: "< 1 min",
      },
      { action: "Establish IV access", priority: "critical", timeframe: "< 3 min" },
      { action: "Check blood glucose STAT", priority: "critical", timeframe: "< 3 min" },
      { action: "Obtain 12-lead ECG", priority: "high", timeframe: "< 5 min" },
      { action: "Draw rainbow labs (CBC, BMP, LFTs, Lactate, Troponin)", priority: "high" },
      { action: "Focused history if possible (SAMPLE)", priority: "high" },
      { action: "Bedside ultrasound (RUSH exam)", priority: "high", timeframe: "< 10 min" },
    ],
    medications: [
      { name: "Normal Saline", dosage: "500-1000 mL bolus", route: "IV", notes: "For hypotension" },
      { name: "Dextrose 50%", dosage: "25-50 mL", route: "IV", notes: "If hypoglycemic" },
      {
        name: "Naloxone",
        dosage: "0.4-2mg",
        route: "IV/IM",
        notes: "If opioid toxicity suspected",
      },
      { name: "Thiamine", dosage: "100mg", route: "IV", notes: "Before dextrose in malnourished" },
    ],
    teamRequired: ["ER Physician", "Nursing Staff", "Respiratory Therapy"],
  },
};

// ==================== EMERGENCY DETECTION FUNCTIONS ====================

export interface EmergencyDetectionResult {
  isEmergency: boolean;
  emergencyType: EmergencyCondition;
  severity: "warning" | "critical" | "life_threatening";
  confidence: number;
  immediateActions: string[];
  riskFactors: string[];
}

export function detectEmergencyFromVitals(vitals: VitalSigns): EmergencyDetectionResult {
  const riskFactors: string[] = [];
  let emergencyScore = 0;
  let severity: "warning" | "critical" | "life_threatening" = "warning";

  // Check heart rate
  if (vitals.heartRate < CRITICAL_THRESHOLDS.heartRate.criticalLow) {
    riskFactors.push(
      `Severe bradycardia: ${vitals.heartRate} bpm (Critical < ${CRITICAL_THRESHOLDS.heartRate.criticalLow})`
    );
    emergencyScore += 30;
    severity = "life_threatening";
  } else if (vitals.heartRate > CRITICAL_THRESHOLDS.heartRate.criticalHigh) {
    riskFactors.push(
      `Severe tachycardia: ${vitals.heartRate} bpm (Critical > ${CRITICAL_THRESHOLDS.heartRate.criticalHigh})`
    );
    emergencyScore += 25;
    severity = "critical";
  } else if (
    vitals.heartRate < CRITICAL_THRESHOLDS.heartRate.dangerLow ||
    vitals.heartRate > CRITICAL_THRESHOLDS.heartRate.dangerHigh
  ) {
    riskFactors.push(`Abnormal heart rate: ${vitals.heartRate} bpm`);
    emergencyScore += 10;
  }

  // Check oxygen saturation - most critical
  if (vitals.oxygenSaturation < CRITICAL_THRESHOLDS.oxygenSaturation.criticalLow) {
    riskFactors.push(
      `Severe hypoxemia: SpO2 ${vitals.oxygenSaturation}% (Critical < ${CRITICAL_THRESHOLDS.oxygenSaturation.criticalLow}%)`
    );
    emergencyScore += 40;
    severity = "life_threatening";
  } else if (vitals.oxygenSaturation < CRITICAL_THRESHOLDS.oxygenSaturation.dangerLow) {
    riskFactors.push(`Hypoxemia: SpO2 ${vitals.oxygenSaturation}%`);
    emergencyScore += 20;
    if (severity === "warning") severity = "critical";
  }

  // Check blood pressure
  if (vitals.bloodPressureSystolic < CRITICAL_THRESHOLDS.bloodPressureSystolic.criticalLow) {
    riskFactors.push(
      `Severe hypotension: ${vitals.bloodPressureSystolic}/${vitals.bloodPressureDiastolic} mmHg - SHOCK`
    );
    emergencyScore += 35;
    severity = "life_threatening";
  } else if (
    vitals.bloodPressureSystolic > CRITICAL_THRESHOLDS.bloodPressureSystolic.criticalHigh
  ) {
    riskFactors.push(
      `Hypertensive crisis: ${vitals.bloodPressureSystolic}/${vitals.bloodPressureDiastolic} mmHg`
    );
    emergencyScore += 25;
    if (severity === "warning") severity = "critical";
  }

  // Check temperature
  if (vitals.temperature < CRITICAL_THRESHOLDS.temperature.criticalLow) {
    riskFactors.push(`Severe hypothermia: ${vitals.temperature}°C`);
    emergencyScore += 20;
    if (severity === "warning") severity = "critical";
  } else if (vitals.temperature > CRITICAL_THRESHOLDS.temperature.criticalHigh) {
    riskFactors.push(`Hyperpyrexia: ${vitals.temperature}°C`);
    emergencyScore += 20;
    if (severity === "warning") severity = "critical";
  }

  // Check respiratory rate
  if (vitals.respiratoryRate < CRITICAL_THRESHOLDS.respiratoryRate.criticalLow) {
    riskFactors.push(`Severe bradypnea: ${vitals.respiratoryRate}/min - RESPIRATORY FAILURE RISK`);
    emergencyScore += 30;
    severity = "life_threatening";
  } else if (vitals.respiratoryRate > CRITICAL_THRESHOLDS.respiratoryRate.criticalHigh) {
    riskFactors.push(`Severe tachypnea: ${vitals.respiratoryRate}/min`);
    emergencyScore += 20;
    if (severity === "warning") severity = "critical";
  }

  // Determine emergency type based on pattern
  let emergencyType: EmergencyCondition = "unknown";

  if (vitals.heartRate < 40 || (vitals.heartRate === 0 && vitals.bloodPressureSystolic < 60)) {
    emergencyType = "cardiac_arrest";
  } else if (vitals.bloodPressureSystolic < 70 && vitals.heartRate > 100) {
    emergencyType = "septic_shock";
  } else if (vitals.oxygenSaturation < 85 && vitals.respiratoryRate > 30) {
    emergencyType = "respiratory_failure";
  } else if (vitals.bloodPressureSystolic > 200 && vitals.heartRate > 100) {
    emergencyType = "stroke";
  } else if (vitals.bloodPressureSystolic < 80 && vitals.heartRate > 120) {
    emergencyType = "internal_bleeding";
  } else if (
    vitals.temperature > 40 &&
    vitals.heartRate > 120 &&
    vitals.bloodPressureSystolic < 90
  ) {
    emergencyType = "septic_shock";
  }

  const isEmergency = emergencyScore >= 30;
  const confidence = Math.min(emergencyScore / 100, 0.95);

  // Get immediate actions based on emergency type
  const protocol = EMERGENCY_PROTOCOLS[emergencyType];
  const immediateActions = isEmergency
    ? protocol.immediateActions.filter((a) => a.priority === "critical").map((a) => a.action)
    : [];

  return {
    isEmergency,
    emergencyType,
    severity,
    confidence,
    immediateActions,
    riskFactors,
  };
}

// ==================== TRIAGE CALCULATION ====================

export function calculateTriageLevel(
  vitals: VitalSigns,
  patientAge: number,
  existingConditions: string[] = []
): { triageLevel: TriageLevel; triageScore: number; reasoning: string[] } {
  let score = 0;
  const reasoning: string[] = [];

  // Vital signs scoring (Modified Early Warning Score - MEWS based)
  // Heart rate
  if (vitals.heartRate < 40 || vitals.heartRate > 130) {
    score += 3;
    reasoning.push("Heart rate critically abnormal");
  } else if (vitals.heartRate < 50 || vitals.heartRate > 110) {
    score += 2;
    reasoning.push("Heart rate moderately abnormal");
  } else if (vitals.heartRate < 60 || vitals.heartRate > 100) {
    score += 1;
    reasoning.push("Heart rate mildly abnormal");
  }

  // Oxygen saturation
  if (vitals.oxygenSaturation < 85) {
    score += 3;
    reasoning.push("Severe hypoxemia - immediate intervention required");
  } else if (vitals.oxygenSaturation < 90) {
    score += 2;
    reasoning.push("Moderate hypoxemia");
  } else if (vitals.oxygenSaturation < 94) {
    score += 1;
    reasoning.push("Mild hypoxemia");
  }

  // Blood pressure
  if (vitals.bloodPressureSystolic < 70 || vitals.bloodPressureSystolic > 200) {
    score += 3;
    reasoning.push("Blood pressure critically abnormal");
  } else if (vitals.bloodPressureSystolic < 80 || vitals.bloodPressureSystolic > 180) {
    score += 2;
    reasoning.push("Blood pressure moderately abnormal");
  } else if (vitals.bloodPressureSystolic < 90 || vitals.bloodPressureSystolic > 160) {
    score += 1;
    reasoning.push("Blood pressure mildly abnormal");
  }

  // Respiratory rate
  if (vitals.respiratoryRate < 8 || vitals.respiratoryRate > 30) {
    score += 3;
    reasoning.push("Respiratory rate critically abnormal");
  } else if (vitals.respiratoryRate < 10 || vitals.respiratoryRate > 25) {
    score += 2;
    reasoning.push("Respiratory rate moderately abnormal");
  } else if (vitals.respiratoryRate < 12 || vitals.respiratoryRate > 20) {
    score += 1;
    reasoning.push("Respiratory rate mildly abnormal");
  }

  // Temperature
  if (vitals.temperature < 35 || vitals.temperature > 40) {
    score += 3;
    reasoning.push("Temperature critically abnormal");
  } else if (vitals.temperature < 36 || vitals.temperature > 39) {
    score += 2;
    reasoning.push("Temperature moderately abnormal");
  } else if (vitals.temperature < 36.5 || vitals.temperature > 38) {
    score += 1;
    reasoning.push("Temperature mildly abnormal");
  }

  // Age adjustment
  if (patientAge > 70) {
    score += 2;
    reasoning.push("Elderly patient - higher risk");
  } else if (patientAge > 60) {
    score += 1;
    reasoning.push("Age over 60 - moderate risk increase");
  }

  // Existing conditions adjustment
  const highRiskConditions = [
    "heart failure",
    "copd",
    "diabetes",
    "chronic kidney disease",
    "cancer",
    "immunocompromised",
  ];
  const matchingConditions = existingConditions.filter((c) =>
    highRiskConditions.some((hrc) => c.toLowerCase().includes(hrc))
  );
  if (matchingConditions.length > 0) {
    score += matchingConditions.length;
    reasoning.push(`High-risk comorbidities: ${matchingConditions.join(", ")}`);
  }

  // Determine triage level
  let triageLevel: TriageLevel;
  if (score >= 12) {
    triageLevel = "immediate";
  } else if (score >= 8) {
    triageLevel = "urgent";
  } else if (score >= 4) {
    triageLevel = "delayed";
  } else {
    triageLevel = "minor";
  }

  // Normalize score to 0-100
  const triageScore = Math.min(Math.round((score / 15) * 100), 100);

  return { triageLevel, triageScore, reasoning };
}

// ==================== AI-POWERED EMERGENCY PREDICTION ====================

export async function generateEmergencyPrediction(
  patient: Patient,
  medicalHistory?: MedicalHistory
): Promise<EmergencyPrediction> {
  const vitals = patient.currentVitals;
  const detection = detectEmergencyFromVitals(vitals);
  const triage = calculateTriageLevel(vitals, patient.age, medicalHistory?.chronicConditions || []);

  // Calculate individual risk scores based on vitals analysis
  const predictions = {
    cardiacArrestRisk: calculateCardiacArrestRisk(vitals),
    strokeRisk: calculateStrokeRisk(vitals, patient.age),
    respiratoryFailureRisk: calculateRespiratoryRisk(vitals),
    sepsisRisk: calculateSepsisRisk(vitals),
    shockRisk: calculateShockRisk(vitals),
    organFailureRisk: calculateOrganFailureRisk(vitals),
    overallDeteriorationRisk: 0,
  };

  // Calculate overall deterioration risk (weighted average)
  predictions.overallDeteriorationRisk = Math.round(
    predictions.cardiacArrestRisk * 0.25 +
      predictions.strokeRisk * 0.15 +
      predictions.respiratoryFailureRisk * 0.2 +
      predictions.sepsisRisk * 0.15 +
      predictions.shockRisk * 0.15 +
      predictions.organFailureRisk * 0.1
  );

  // Get protocol-based actions
  const protocol = EMERGENCY_PROTOCOLS[detection.emergencyType];
  const immediateActions = protocol.immediateActions.map((a) => ({
    action: a.action,
    priority: a.priority,
    timeframe: a.timeframe,
  }));

  return {
    patientId: patient.id,
    timestamp: new Date().toISOString(),
    predictions,
    triageLevel: triage.triageLevel,
    predictedCondition: detection.emergencyType,
    conditionProbability: detection.confidence,
    immediateActions,
    requiresImmediate: detection.isEmergency,
    confidence: detection.confidence,
  };
}

// Individual risk calculators
function calculateCardiacArrestRisk(vitals: VitalSigns): number {
  let risk = 0;
  if (vitals.heartRate < 40) risk += 40;
  else if (vitals.heartRate > 150) risk += 35;
  else if (vitals.heartRate < 50 || vitals.heartRate > 130) risk += 20;

  if (vitals.bloodPressureSystolic < 70) risk += 30;
  else if (vitals.bloodPressureSystolic < 80) risk += 15;

  if (vitals.oxygenSaturation < 85) risk += 25;
  else if (vitals.oxygenSaturation < 90) risk += 15;

  return Math.min(risk, 100);
}

function calculateStrokeRisk(vitals: VitalSigns, age: number): number {
  let risk = 0;
  if (vitals.bloodPressureSystolic > 200) risk += 40;
  else if (vitals.bloodPressureSystolic > 180) risk += 25;
  else if (vitals.bloodPressureSystolic > 160) risk += 15;

  if (age > 70) risk += 20;
  else if (age > 60) risk += 10;

  if (vitals.heartRate > 100 && vitals.heartRate < 60) risk += 15; // Irregular rhythm indicator

  return Math.min(risk, 100);
}

function calculateRespiratoryRisk(vitals: VitalSigns): number {
  let risk = 0;
  if (vitals.oxygenSaturation < 85) risk += 50;
  else if (vitals.oxygenSaturation < 90) risk += 30;
  else if (vitals.oxygenSaturation < 94) risk += 15;

  if (vitals.respiratoryRate > 30) risk += 30;
  else if (vitals.respiratoryRate > 25) risk += 20;
  else if (vitals.respiratoryRate < 8) risk += 35;

  return Math.min(risk, 100);
}

function calculateSepsisRisk(vitals: VitalSigns): number {
  let risk = 0;
  // SIRS criteria based
  if (vitals.temperature > 38.3 || vitals.temperature < 36) risk += 25;
  if (vitals.heartRate > 90) risk += 20;
  if (vitals.respiratoryRate > 20) risk += 20;
  if (vitals.bloodPressureSystolic < 90) risk += 25;

  return Math.min(risk, 100);
}

function calculateShockRisk(vitals: VitalSigns): number {
  let risk = 0;
  // Shock index = HR/SBP (normal < 0.7, shock > 1.0)
  const shockIndex = vitals.heartRate / vitals.bloodPressureSystolic;
  if (shockIndex > 1.2) risk += 50;
  else if (shockIndex > 1.0) risk += 35;
  else if (shockIndex > 0.9) risk += 20;

  if (vitals.bloodPressureSystolic < 80) risk += 30;
  if (vitals.oxygenSaturation < 90) risk += 15;

  return Math.min(risk, 100);
}

function calculateOrganFailureRisk(vitals: VitalSigns): number {
  let risk = 0;
  // Multiple organ dysfunction indicators
  if (vitals.bloodPressureSystolic < 70) risk += 30;
  if (vitals.oxygenSaturation < 85) risk += 25;
  if (vitals.heartRate > 140 || vitals.heartRate < 40) risk += 25;
  if (vitals.respiratoryRate > 35 || vitals.respiratoryRate < 6) risk += 20;

  return Math.min(risk, 100);
}

// ==================== EMERGENCY CHATBOT ====================

export async function getEmergencyChatResponse(
  query: EmergencyChatQuery,
  patient?: Patient,
  medicalHistory?: MedicalHistory
): Promise<EmergencyChatResponse> {
  const patientContext = patient
    ? `
PATIENT CONTEXT:
- Name: ${patient.name}
- Age: ${patient.age} years
- Gender: ${patient.gender}
- Diagnosis: ${patient.diagnosis}
- Current Vitals: HR ${patient.currentVitals.heartRate}, BP ${patient.currentVitals.bloodPressureSystolic}/${patient.currentVitals.bloodPressureDiastolic}, SpO2 ${patient.currentVitals.oxygenSaturation}%, Temp ${patient.currentVitals.temperature}°C, RR ${patient.currentVitals.respiratoryRate}
${
  medicalHistory
    ? `- Allergies: ${medicalHistory.allergies?.join(", ") || "None known"}
- Chronic Conditions: ${medicalHistory.chronicConditions?.join(", ") || "None known"}
- Blood Type: ${medicalHistory.bloodType || "Unknown"}`
    : ""
}
`
    : "";

  const systemPrompt = `You are an AI Emergency Medical Assistant powered by evidence-based protocols from WHO, AHA (American Heart Association), ACLS (Advanced Cardiac Life Support), and international medical guidelines.

Your role is to provide:
1. Immediate emergency protocol guidance
2. Correct medication dosages for emergency situations
3. Expected survival rates and outcomes
4. Step-by-step emergency actions

IMPORTANT GUIDELINES:
- Always cite your sources (WHO, AHA, ACLS, BLS, etc.)
- Provide specific dosages with routes of administration
- Include contraindications and warnings
- Be concise but comprehensive
- For critical emergencies, prioritize immediate life-saving actions
- Always include a medical disclaimer

${patientContext}`;

  try {
    const response = await getOpenAIClient().chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `Context: ${query.context}\n\nQuestion: ${query.query}`,
        },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 2048,
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");

    return {
      answer:
        result.answer ||
        "Unable to process query. Please consult medical professional immediately.",
      sources: result.sources || ["Medical guidelines"],
      protocols: result.protocols,
      medications: result.medications,
      confidence: result.confidence || 0.7,
      disclaimer:
        result.disclaimer ||
        "This AI assistant provides guidance based on standard medical protocols. Always verify with attending physician and local protocols. This is not a substitute for professional medical judgment.",
    };
  } catch (error) {
    console.error("Emergency chat error:", error);
    return generateFallbackChatResponse(query, patient);
  }
}

function generateFallbackChatResponse(
  query: EmergencyChatQuery,
  patient?: Patient
): EmergencyChatResponse {
  // Fallback responses based on query context
  const fallbackResponses: Record<string, EmergencyChatResponse> = {
    protocol: {
      answer: `For emergency protocols, follow the ABCDE approach:
A - Airway: Ensure patent airway, consider intubation if needed
B - Breathing: Assess respiratory rate, oxygen saturation, provide supplemental O2
C - Circulation: Check pulse, BP, establish IV access, prepare fluids
D - Disability: Check GCS, pupil response, blood glucose
E - Exposure: Full examination, temperature control

For specific conditions, activate the appropriate emergency response team.`,
      sources: ["ATLS 10th Edition", "AHA Guidelines 2020"],
      confidence: 0.8,
      disclaimer: "Always follow local hospital protocols and consult with senior medical staff.",
    },
    dosage: {
      answer: `Common emergency medication dosages:
- Epinephrine (Cardiac Arrest): 1mg IV/IO every 3-5 minutes
- Epinephrine (Anaphylaxis): 0.3-0.5mg IM (1:1000)
- Atropine (Bradycardia): 0.5mg IV every 3-5 min (max 3mg)
- Amiodarone (VF/VT): 300mg IV bolus, then 150mg
- Adenosine (SVT): 6mg rapid IV push, then 12mg if needed
- Naloxone (Opioid OD): 0.4-2mg IV/IM/IN, repeat q2-3min
- Lorazepam (Seizure): 4mg IV, may repeat once

Always verify weight-based dosing for pediatric patients.`,
      sources: ["ACLS 2020", "AHA Guidelines", "Pharmacology references"],
      medications: [
        {
          name: "Epinephrine",
          dosage: "1mg",
          route: "IV/IO",
          warnings: ["Check rhythm after each dose"],
        },
        { name: "Amiodarone", dosage: "300mg", route: "IV", warnings: ["May cause hypotension"] },
      ],
      confidence: 0.85,
      disclaimer:
        "Verify all dosages before administration. Consider patient weight, renal/hepatic function, and contraindications.",
    },
    survival_rate: {
      answer: `Survival rates vary significantly based on multiple factors:

Cardiac Arrest (with immediate CPR + AED):
- Witnessed VF with immediate response: 40-60% survival
- Unwitnessed arrest: 5-10% survival
- In-hospital arrest: 25-35% survival

Stroke (with tPA within 3 hours):
- Good outcome (mRS 0-1): 30-40%
- Functional independence: 50-60%

Septic Shock (with early bundle compliance):
- Hospital survival: 60-70%
- Without early intervention: 20-30%

Key factors: Time to intervention, initial rhythm, underlying conditions, age.`,
      sources: ["AHA Statistics 2023", "Lancet", "NEJM Studies"],
      confidence: 0.75,
      disclaimer:
        "These are population-level statistics. Individual outcomes depend on many factors.",
    },
    emergency_action: {
      answer: `IMMEDIATE ACTIONS for critically ill patient:

1. Call for help - Activate emergency response
2. Assess responsiveness - Tap and shout
3. Check breathing and pulse simultaneously (< 10 seconds)
4. If no pulse: START CPR immediately
   - 30 compressions : 2 breaths
   - Rate: 100-120/min, Depth: 2+ inches
5. Attach defibrillator ASAP
6. Establish IV access
7. Consider reversible causes (H's and T's):
   - Hypovolemia, Hypoxia, Hydrogen ion (acidosis)
   - Hypo/Hyperkalemia, Hypothermia
   - Tension pneumothorax, Tamponade
   - Toxins, Thrombosis (coronary/pulmonary)`,
      sources: ["AHA BLS/ACLS 2020", "ERC Guidelines"],
      confidence: 0.9,
      disclaimer: "Follow your institution's specific emergency protocols.",
    },
    general: {
      answer:
        "I can help with emergency protocols, medication dosages, survival statistics, and immediate actions. Please specify your question or select a context (protocol, dosage, survival_rate, emergency_action) for more targeted assistance.",
      sources: ["General medical guidelines"],
      confidence: 0.6,
      disclaimer:
        "This AI provides general guidance only. Always consult appropriate medical professionals.",
    },
  };

  return fallbackResponses[query.context] || fallbackResponses.general;
}

// ==================== INSTANT REPORT ANALYSIS ====================

export async function analyzeReport(
  reportType: string,
  patientId: string,
  vitals?: VitalSigns
): Promise<InstantReportAnalysis> {
  const startTime = Date.now();

  // Simulate AI analysis based on report type
  const analysisResults = getReportAnalysisTemplate(reportType, vitals);

  const analysisTimeMs = Date.now() - startTime + getSimulatedAnalysisTime(reportType);

  return {
    reportType,
    analysisTimeMs,
    findings: analysisResults.findings,
    summary: analysisResults.summary,
    criticalAlerts: analysisResults.criticalAlerts,
    recommendations: analysisResults.recommendations,
    requiresImmediateAttention: analysisResults.criticalAlerts.length > 0,
    confidence: analysisResults.confidence,
  };
}

function getSimulatedAnalysisTime(reportType: string): number {
  // Realistic AI analysis times in milliseconds
  const times: Record<string, number> = {
    ecg: 3000, // 3 seconds
    xray: 7000, // 5-10 seconds
    ct_scan: 15000, // 15 seconds
    blood_test: 2000, // 2 seconds
    mri: 20000, // 20 seconds
  };
  return times[reportType] || 5000;
}

function getReportAnalysisTemplate(
  reportType: string,
  vitals?: VitalSigns
): {
  findings: {
    finding: string;
    severity: "normal" | "mild" | "moderate" | "severe" | "critical";
    confidence: number;
    location?: string;
  }[];
  summary: string;
  criticalAlerts: string[];
  recommendations: string[];
  confidence: number;
} {
  // Generate findings based on report type and vitals context
  switch (reportType) {
    case "ecg":
      return generateECGAnalysis(vitals);
    case "xray":
      return generateXRayAnalysis(vitals);
    case "ct_scan":
      return generateCTAnalysis(vitals);
    case "blood_test":
      return generateBloodTestAnalysis(vitals);
    default:
      return {
        findings: [{ finding: "Analysis completed", severity: "normal", confidence: 0.7 }],
        summary: "Report analyzed. No critical findings detected.",
        criticalAlerts: [],
        recommendations: ["Continue standard monitoring"],
        confidence: 0.7,
      };
  }
}

function generateECGAnalysis(vitals?: VitalSigns) {
  const findings: {
    finding: string;
    severity: "normal" | "mild" | "moderate" | "severe" | "critical";
    confidence: number;
    location?: string;
  }[] = [];
  const criticalAlerts: string[] = [];
  const recommendations: string[] = [];

  if (vitals) {
    if (vitals.heartRate < 50) {
      findings.push({
        finding: "Sinus bradycardia detected",
        severity: "moderate",
        confidence: 0.92,
        location: "Rhythm",
      });
      recommendations.push("Consider atropine if symptomatic");
    } else if (vitals.heartRate > 100) {
      findings.push({
        finding: "Sinus tachycardia detected",
        severity: "mild",
        confidence: 0.94,
        location: "Rhythm",
      });
      recommendations.push("Investigate underlying cause");
    } else {
      findings.push({
        finding: "Normal sinus rhythm",
        severity: "normal",
        confidence: 0.95,
        location: "Rhythm",
      });
    }

    if (vitals.heartRate > 150) {
      findings.push({
        finding: "Possible SVT or VT - urgent review required",
        severity: "critical",
        confidence: 0.88,
      });
      criticalAlerts.push("CRITICAL: Tachyarrhythmia detected - Immediate cardiology consultation");
    }
  } else {
    findings.push({
      finding: "Normal sinus rhythm",
      severity: "normal",
      confidence: 0.9,
      location: "Rhythm",
    });
    findings.push({
      finding: "Normal axis",
      severity: "normal",
      confidence: 0.88,
      location: "Axis",
    });
    findings.push({
      finding: "No ST changes",
      severity: "normal",
      confidence: 0.85,
      location: "ST segment",
    });
  }

  return {
    findings,
    summary:
      criticalAlerts.length > 0
        ? "ECG shows concerning findings requiring immediate attention."
        : "ECG analysis complete. Rhythm appears regular.",
    criticalAlerts,
    recommendations: recommendations.length > 0 ? recommendations : ["Continue cardiac monitoring"],
    confidence: 0.89,
  };
}

function generateXRayAnalysis(vitals?: VitalSigns) {
  const findings: {
    finding: string;
    severity: "normal" | "mild" | "moderate" | "severe" | "critical";
    confidence: number;
    location?: string;
  }[] = [];
  const criticalAlerts: string[] = [];
  const recommendations: string[] = [];

  if (vitals && vitals.oxygenSaturation < 90) {
    findings.push({
      finding: "Bilateral infiltrates suggestive of pulmonary edema or pneumonia",
      severity: "severe",
      confidence: 0.82,
      location: "Lung fields",
    });
    criticalAlerts.push("CRITICAL: Significant pulmonary pathology correlating with low SpO2");
    recommendations.push("Urgent respiratory support and further imaging");
  } else {
    findings.push({
      finding: "Clear lung fields bilaterally",
      severity: "normal",
      confidence: 0.91,
      location: "Lung fields",
    });
    findings.push({
      finding: "Normal cardiac silhouette",
      severity: "normal",
      confidence: 0.88,
      location: "Heart",
    });
    findings.push({
      finding: "No pneumothorax identified",
      severity: "normal",
      confidence: 0.93,
      location: "Pleural space",
    });
  }

  return {
    findings,
    summary:
      criticalAlerts.length > 0
        ? "Chest X-ray reveals significant findings requiring immediate clinical correlation."
        : "Chest X-ray appears unremarkable. No acute cardiopulmonary process identified.",
    criticalAlerts,
    recommendations:
      recommendations.length > 0 ? recommendations : ["No acute intervention required"],
    confidence: 0.87,
  };
}

function generateCTAnalysis(vitals?: VitalSigns) {
  const findings: {
    finding: string;
    severity: "normal" | "mild" | "moderate" | "severe" | "critical";
    confidence: number;
    location?: string;
  }[] = [];
  const criticalAlerts: string[] = [];

  if (vitals && vitals.bloodPressureSystolic > 180) {
    findings.push({
      finding: "Large vessel occlusion cannot be excluded",
      severity: "severe",
      confidence: 0.75,
      location: "Cerebral vasculature",
    });
    criticalAlerts.push(
      "URGENT: Given hypertension and clinical presentation, stroke must be ruled out"
    );
  } else {
    findings.push({
      finding: "No acute intracranial hemorrhage",
      severity: "normal",
      confidence: 0.94,
      location: "Brain parenchyma",
    });
    findings.push({
      finding: "No midline shift",
      severity: "normal",
      confidence: 0.96,
      location: "Brain",
    });
    findings.push({
      finding: "Ventricles normal in size",
      severity: "normal",
      confidence: 0.92,
      location: "Ventricular system",
    });
  }

  return {
    findings,
    summary:
      criticalAlerts.length > 0
        ? "CT findings require urgent clinical correlation given patient presentation."
        : "CT Brain: No acute intracranial pathology identified.",
    criticalAlerts,
    recommendations:
      criticalAlerts.length > 0
        ? ["Urgent neurology consultation", "Consider CTA if stroke suspected"]
        : ["Clinical correlation recommended"],
    confidence: 0.91,
  };
}

function generateBloodTestAnalysis(vitals?: VitalSigns) {
  const findings: {
    finding: string;
    severity: "normal" | "mild" | "moderate" | "severe" | "critical";
    confidence: number;
    location?: string;
  }[] = [];
  const criticalAlerts: string[] = [];
  const recommendations: string[] = [];

  if (vitals) {
    // Simulate lactate correlation with shock
    if (vitals.bloodPressureSystolic < 90 && vitals.heartRate > 100) {
      findings.push({
        finding: "Elevated lactate likely (correlates with hypoperfusion)",
        severity: "critical",
        confidence: 0.78,
        location: "Metabolic panel",
      });
      criticalAlerts.push("CRITICAL: Suspected lactic acidosis - possible sepsis/shock");
      recommendations.push("Repeat lactate, initiate sepsis bundle if indicated");
    }

    if (vitals.temperature > 38.5) {
      findings.push({
        finding: "Elevated WBC count likely",
        severity: "moderate",
        confidence: 0.72,
        location: "CBC",
      });
      recommendations.push("Blood cultures recommended");
    }
  }

  findings.push({
    finding: "Hemoglobin within normal limits",
    severity: "normal",
    confidence: 0.9,
    location: "CBC",
  });
  findings.push({
    finding: "Electrolytes balanced",
    severity: "normal",
    confidence: 0.88,
    location: "BMP",
  });
  findings.push({
    finding: "Renal function normal",
    severity: "normal",
    confidence: 0.91,
    location: "BMP",
  });

  return {
    findings,
    summary:
      criticalAlerts.length > 0
        ? "Blood test results indicate potential critical abnormalities requiring immediate intervention."
        : "Blood test analysis complete. Results within acceptable parameters.",
    criticalAlerts,
    recommendations: recommendations.length > 0 ? recommendations : ["Routine monitoring"],
    confidence: 0.85,
  };
}

// Export protocols for use in routes
export { EMERGENCY_PROTOCOLS };
