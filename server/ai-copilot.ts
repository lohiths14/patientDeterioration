import OpenAI from "openai";
import type { Patient, VitalSigns } from "@shared/schema";
import { vitalRanges } from "@shared/schema";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
// Lazy initialization to avoid issues in test environments
let openai: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  // In test environment, always create a new instance to avoid mock pollution
  if (process.env.NODE_ENV === 'test') {
    return new OpenAI({
      apiKey: process.env.OPENAI_API_KEY || 'test-key',
      dangerouslyAllowBrowser: true
    });
  }
  
  if (!openai) {
    openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }
  return openai;
}

export interface AIInsight {
  summary: string;
  riskExplanation: string;
  predictedTimeline: string;
  recommendations: string[];
  confidence: number;
  criticalFindings: string[];
  trendAnalysis: string;
}

function getVitalStatus(vitals: VitalSigns): Record<string, { value: number | string; status: string; deviation: string }> {
  const status: Record<string, { value: number | string; status: string; deviation: string }> = {};

  const checkRange = (value: number, range: { min: number; max: number }, name: string) => {
    if (value < range.min) {
      return { value, status: "LOW", deviation: `${(range.min - value).toFixed(1)} below normal` };
    } else if (value > range.max) {
      return { value, status: "HIGH", deviation: `${(value - range.max).toFixed(1)} above normal` };
    }
    return { value, status: "NORMAL", deviation: "within range" };
  };

  status.heartRate = checkRange(vitals.heartRate, vitalRanges.heartRate, "Heart Rate");
  status.bloodPressureSystolic = checkRange(vitals.bloodPressureSystolic, vitalRanges.bloodPressureSystolic, "Systolic BP");
  status.bloodPressureDiastolic = checkRange(vitals.bloodPressureDiastolic, vitalRanges.bloodPressureDiastolic, "Diastolic BP");
  status.oxygenSaturation = checkRange(vitals.oxygenSaturation, vitalRanges.oxygenSaturation, "SpO2");
  status.temperature = checkRange(vitals.temperature, vitalRanges.temperature, "Temperature");
  status.respiratoryRate = checkRange(vitals.respiratoryRate, vitalRanges.respiratoryRate, "Respiratory Rate");

  return status;
}

function analyzeTrends(history: VitalSigns[]): string {
  if (!history || history.length < 3) return "Insufficient data for trend analysis";

  const recent = history.slice(-6);
  const trends: string[] = [];

  const avgHR = recent.reduce((sum, v) => sum + v.heartRate, 0) / recent.length;
  const latestHR = recent[recent.length - 1].heartRate;
  if (latestHR > avgHR + 10) trends.push("Heart rate trending upward");
  if (latestHR < avgHR - 10) trends.push("Heart rate trending downward");

  const avgSpO2 = recent.reduce((sum, v) => sum + v.oxygenSaturation, 0) / recent.length;
  const latestSpO2 = recent[recent.length - 1].oxygenSaturation;
  if (latestSpO2 < avgSpO2 - 2) trends.push("Oxygen saturation declining");

  const avgTemp = recent.reduce((sum, v) => sum + v.temperature, 0) / recent.length;
  const latestTemp = recent[recent.length - 1].temperature;
  if (latestTemp > avgTemp + 0.5) trends.push("Temperature rising");

  return trends.length > 0 ? trends.join(". ") : "Vital signs relatively stable";
}

export async function generatePatientInsights(patient: Patient): Promise<AIInsight> {
  const vitalStatus = getVitalStatus(patient.currentVitals);
  const trendAnalysis = analyzeTrends((patient.vitalsHistory as VitalSigns[]) || []);

  const abnormalVitals = Object.entries(vitalStatus)
    .filter(([_, data]) => data.status !== "NORMAL")
    .map(([name, data]) => `${name}: ${data.value} (${data.status}, ${data.deviation})`);

  const prompt = `You are an AI clinical decision support system analyzing patient vital signs. Provide a comprehensive clinical assessment.

PATIENT INFORMATION:
- Name: ${patient.name}
- Age: ${patient.age} years
- Gender: ${patient.gender}
- Diagnosis: ${patient.diagnosis}
- Current Risk Level: ${patient.riskLevel.toUpperCase()}
- Risk Score: ${patient.riskScore}/100

CURRENT VITAL SIGNS:
- Heart Rate: ${patient.currentVitals.heartRate} bpm (Normal: 60-100)
- Blood Pressure: ${patient.currentVitals.bloodPressureSystolic}/${patient.currentVitals.bloodPressureDiastolic} mmHg (Normal: 90-140/60-90)
- Oxygen Saturation: ${patient.currentVitals.oxygenSaturation}% (Normal: >95%)
- Temperature: ${patient.currentVitals.temperature}°C (Normal: 36.1-37.2)
- Respiratory Rate: ${patient.currentVitals.respiratoryRate}/min (Normal: 12-20)

ABNORMAL FINDINGS:
${abnormalVitals.length > 0 ? abnormalVitals.join("\n") : "All vitals within normal range"}

TREND ANALYSIS:
${trendAnalysis}

Provide your assessment in JSON format:
{
  "summary": "A 2-3 sentence clinical summary of the patient's current status",
  "riskExplanation": "Explanation of why the patient is at their current risk level",
  "predictedTimeline": "Predicted timeline for deterioration or improvement (e.g., 'Stable for next 4-6 hours' or 'May require intervention within 2 hours')",
  "recommendations": ["Array of 3-5 specific clinical recommendations"],
  "confidence": 0.85,
  "criticalFindings": ["Array of any critical findings requiring immediate attention, empty if none"]
}`;

  try {
    const response = await getOpenAIClient().chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are a clinical decision support AI assistant. Provide evidence-based assessments using medical terminology appropriately. Always prioritize patient safety."
        },
        { role: "user", content: prompt }
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 1024,
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");

    return {
      summary: result.summary || "Unable to generate summary",
      riskExplanation: result.riskExplanation || "Risk assessment based on vital sign analysis",
      predictedTimeline: result.predictedTimeline || "Continue monitoring",
      recommendations: result.recommendations || ["Continue standard monitoring protocol"],
      confidence: result.confidence || 0.75,
      criticalFindings: result.criticalFindings || [],
      trendAnalysis,
    };
  } catch (error) {
    console.error("AI Copilot error:", error);
    // Return fallback insights with patient name included
    return generateFallbackInsights(patient, abnormalVitals, trendAnalysis);
  }
}

function generateFallbackInsights(patient: Patient, abnormalVitals: string[], trendAnalysis: string): AIInsight {
  const riskMessages: Record<string, string> = {
    critical: `${patient.name} shows multiple critical vital sign abnormalities requiring immediate clinical attention.`,
    high: `${patient.name} has elevated risk. Multiple vital signs outside normal parameters suggest potential deterioration.`,
    medium: `${patient.name} has moderate risk level. Some vital signs warrant close monitoring.`,
    low: `${patient.name} vitals are generally stable with no immediate concerns.`
  };

  const recommendations: Record<string, string[]> = {
    critical: [
      "Notify attending physician immediately",
      "Prepare for rapid response intervention",
      "Increase monitoring frequency to continuous",
      "Review and prepare emergency medications",
      "Consider ICU transfer evaluation"
    ],
    high: [
      "Increase vital sign monitoring frequency",
      "Notify charge nurse of elevated risk status",
      "Review current medication regimen",
      "Prepare for potential intervention"
    ],
    medium: [
      "Continue standard monitoring protocol",
      "Document any symptom changes",
      "Review vital sign trends at shift change"
    ],
    low: [
      "Maintain current care plan",
      "Standard vital sign monitoring",
      "Encourage patient mobility as appropriate"
    ]
  };

  const timelines: Record<string, string> = {
    critical: "Immediate intervention may be required within 1-2 hours",
    high: "Close monitoring needed; reassess within 2-4 hours",
    medium: "Stable for next 4-6 hours with standard monitoring",
    low: "Expected to remain stable for 8+ hours"
  };

  return {
    summary: `${patient.name} is a ${patient.age}-year-old ${patient.gender} admitted with ${patient.diagnosis}. Current risk level is ${patient.riskLevel.toUpperCase()} with a score of ${patient.riskScore}/100.`,
    riskExplanation: riskMessages[patient.riskLevel],
    predictedTimeline: timelines[patient.riskLevel],
    recommendations: recommendations[patient.riskLevel],
    confidence: 0.7,
    criticalFindings: abnormalVitals.filter(v => v.includes("LOW") && v.includes("oxygenSaturation")),
    trendAnalysis,
  };
}

export async function simulateScenario(
  patient: Patient,
  interventions: { oxygenFlow?: number; fluidBolus?: boolean; medication?: string }
): Promise<{
  projectedVitals: VitalSigns;
  explanation: string;
  riskChange: string;
}> {
  const prompt = `You are a medical simulation engine. Simulate the physiological response of a patient to specific interventions.

PATIENT CONTEXT:
- Diagnosis: ${patient.diagnosis}
- Current Vitals: HR ${patient.currentVitals.heartRate}, BP ${patient.currentVitals.bloodPressureSystolic}/${patient.currentVitals.bloodPressureDiastolic}, SpO2 ${patient.currentVitals.oxygenSaturation}%, Temp ${patient.currentVitals.temperature}C, RR ${patient.currentVitals.respiratoryRate}

INTERVENTIONS:
${interventions.oxygenFlow ? `- Oxygen Therapy: ${interventions.oxygenFlow} L/min` : ""}
${interventions.fluidBolus ? `- Fluid Bolus: 500ml Normal Saline` : ""}
${interventions.medication ? `- Medication: ${interventions.medication}` : ""}

Predict the vital signs after 30 minutes. Provide the response in JSON:
{
  "projectedVitals": {
    "heartRate": number,
    "bloodPressureSystolic": number,
    "bloodPressureDiastolic": number,
    "oxygenSaturation": number,
    "temperature": number,
    "respiratoryRate": number,
    "timestamp": "ISO string"
  },
  "explanation": "Medical explanation of the physiological changes",
  "riskChange": "Description of how the risk level changes (e.g., 'Risk decreases as SpO2 improves')"
}`;

  try {
    const response = await getOpenAIClient().chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: "You are a precise medical simulation AI." },
        { role: "user", content: prompt }
      ],
      response_format: { type: "json_object" },
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");
    return {
      projectedVitals: { ...result.projectedVitals, timestamp: new Date(Date.now() + 30 * 60 * 1000).toISOString() },
      explanation: result.explanation,
      riskChange: result.riskChange
    };
  } catch (error) {
    console.error("Simulation error:", error);
    // Fallback to simple logic if API fails
    const currentVitals = { ...patient.currentVitals };
    const projectedVitals = { ...currentVitals };

    if (interventions.oxygenFlow && interventions.oxygenFlow > 0) {
      const improvement = Math.min(interventions.oxygenFlow * 0.8, 6);
      projectedVitals.oxygenSaturation = Math.min(100, currentVitals.oxygenSaturation + improvement);
      projectedVitals.respiratoryRate = Math.max(12, currentVitals.respiratoryRate - 2);
    }

    if (interventions.fluidBolus) {
      // Fluid bolus increases blood pressure, but cap at reasonable maximum (not below current)
      projectedVitals.bloodPressureSystolic = Math.max(currentVitals.bloodPressureSystolic, Math.min(160, currentVitals.bloodPressureSystolic + 10));
      projectedVitals.bloodPressureDiastolic = Math.max(currentVitals.bloodPressureDiastolic, Math.min(100, currentVitals.bloodPressureDiastolic + 5));
      projectedVitals.heartRate = Math.max(60, currentVitals.heartRate - 5);
    }

    if (interventions.medication === "antipyretic") {
      projectedVitals.temperature = Math.max(36.5, currentVitals.temperature - 0.8);
    }

    projectedVitals.timestamp = new Date(Date.now() + 30 * 60 * 1000).toISOString();

    return {
      projectedVitals,
      explanation: "Projected based on standard physiological responses (Fallback mode)",
      riskChange: "Risk level expected to stabilize"
    };
  }
}
