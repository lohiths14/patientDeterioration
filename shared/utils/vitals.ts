import type { VitalSigns, RiskLevel } from '../schema';
import { vitalRanges } from '../schema';

/**
 * Vital Signs Utilities
 * Shared utilities for vital sign calculations and analysis
 */

// Vital sign thresholds for different severity levels
export const vitalThresholds = {
  heartRate: {
    critical: { min: 40, max: 150 },
    warning: { min: 50, max: 120 },
  },
  bloodPressureSystolic: {
    critical: { min: 70, max: 180 },
    warning: { min: 80, max: 160 },
  },
  bloodPressureDiastolic: {
    critical: { min: 40, max: 120 },
    warning: { min: 50, max: 100 },
  },
  oxygenSaturation: {
    critical: { min: 88, max: 100 },
    warning: { min: 92, max: 100 },
  },
  temperature: {
    critical: { min: 35.0, max: 40.0 },
    warning: { min: 35.5, max: 38.5 },
  },
  respiratoryRate: {
    critical: { min: 8, max: 35 },
    warning: { min: 10, max: 28 },
  },
} as const;

/**
 * Check if a vital value is within normal range
 */
export function isVitalNormal(
  vitalType: keyof typeof vitalRanges,
  value: number
): boolean {
  const range = vitalRanges[vitalType];
  return value >= range.min && value <= range.max;
}

/**
 * Get the status of a vital sign (normal, warning, critical)
 */
export function getVitalStatus(
  vitalType: keyof typeof vitalThresholds,
  value: number
): 'normal' | 'warning' | 'critical' {
  const thresholds = vitalThresholds[vitalType];

  if (value < thresholds.critical.min || value > thresholds.critical.max) {
    return 'critical';
  }
  if (value < thresholds.warning.min || value > thresholds.warning.max) {
    return 'warning';
  }
  return 'normal';
}

/**
 * Get all abnormal vitals from a VitalSigns object
 */
export function getAbnormalVitals(vitals: VitalSigns): string[] {
  const abnormal: string[] = [];

  if (!isVitalNormal('heartRate', vitals.heartRate)) {
    abnormal.push('Heart Rate');
  }
  if (!isVitalNormal('bloodPressureSystolic', vitals.bloodPressureSystolic)) {
    abnormal.push('Systolic BP');
  }
  if (!isVitalNormal('bloodPressureDiastolic', vitals.bloodPressureDiastolic)) {
    abnormal.push('Diastolic BP');
  }
  if (!isVitalNormal('oxygenSaturation', vitals.oxygenSaturation)) {
    abnormal.push('SpO2');
  }
  if (!isVitalNormal('temperature', vitals.temperature)) {
    abnormal.push('Temperature');
  }
  if (!isVitalNormal('respiratoryRate', vitals.respiratoryRate)) {
    abnormal.push('Respiratory Rate');
  }

  return abnormal;
}

/**
 * Calculate risk score from vital signs (0-100)
 */
export function calculateRiskScore(vitals: VitalSigns): { score: number; level: RiskLevel } {
  let score = 0;
  let abnormalCount = 0;

  // Heart rate scoring
  const hrDeviation = Math.abs(vitals.heartRate - 80) / 80;
  if (vitals.heartRate < vitalRanges.heartRate.min || vitals.heartRate > vitalRanges.heartRate.max) {
    score += Math.min(hrDeviation * 30, 25);
    abnormalCount++;
  }

  // Blood pressure scoring
  const bpDeviation = Math.abs(vitals.bloodPressureSystolic - 120) / 120;
  if (vitals.bloodPressureSystolic < vitalRanges.bloodPressureSystolic.min ||
      vitals.bloodPressureSystolic > vitalRanges.bloodPressureSystolic.max) {
    score += Math.min(bpDeviation * 25, 20);
    abnormalCount++;
  }

  // SpO2 scoring (most critical)
  if (vitals.oxygenSaturation < vitalRanges.oxygenSaturation.min) {
    const spo2Deviation = (vitalRanges.oxygenSaturation.min - vitals.oxygenSaturation) / 10;
    score += Math.min(spo2Deviation * 40, 35);
    abnormalCount++;
  }

  // Temperature scoring
  const tempDeviation = Math.abs(vitals.temperature - 37) / 2;
  if (vitals.temperature < vitalRanges.temperature.min ||
      vitals.temperature > vitalRanges.temperature.max) {
    score += Math.min(tempDeviation * 20, 15);
    abnormalCount++;
  }

  // Respiratory rate scoring
  const rrDeviation = Math.abs(vitals.respiratoryRate - 16) / 16;
  if (vitals.respiratoryRate < vitalRanges.respiratoryRate.min ||
      vitals.respiratoryRate > vitalRanges.respiratoryRate.max) {
    score += Math.min(rrDeviation * 20, 15);
    abnormalCount++;
  }

  // Multiple abnormal vitals multiplier
  if (abnormalCount >= 3) {
    score *= 1.3;
  } else if (abnormalCount >= 2) {
    score *= 1.15;
  }

  // Clamp score to 0-100
  const finalScore = Math.min(Math.round(score), 100);

  // Determine risk level
  let level: RiskLevel;
  if (finalScore >= 70) {
    level = 'critical';
  } else if (finalScore >= 50) {
    level = 'high';
  } else if (finalScore >= 25) {
    level = 'medium';
  } else {
    level = 'low';
  }

  return { score: finalScore, level };
}

/**
 * Analyze trends in vital signs history
 */
export function analyzeTrends(history: VitalSigns[]): {
  heartRate: 'stable' | 'increasing' | 'decreasing';
  oxygenSaturation: 'stable' | 'increasing' | 'decreasing';
  temperature: 'stable' | 'increasing' | 'decreasing';
  bloodPressure: 'stable' | 'increasing' | 'decreasing';
  respiratoryRate: 'stable' | 'increasing' | 'decreasing';
  summary: string;
} {
  if (!history || history.length < 3) {
    return {
      heartRate: 'stable',
      oxygenSaturation: 'stable',
      temperature: 'stable',
      bloodPressure: 'stable',
      respiratoryRate: 'stable',
      summary: 'Insufficient data for trend analysis',
    };
  }

  const recent = history.slice(-6);
  const calculateTrend = (values: number[], threshold: number): 'stable' | 'increasing' | 'decreasing' => {
    const avg = values.reduce((sum, v) => sum + v, 0) / values.length;
    const latest = values[values.length - 1];
    const diff = latest - avg;

    if (Math.abs(diff) < threshold) return 'stable';
    return diff > 0 ? 'increasing' : 'decreasing';
  };

  const hrTrend = calculateTrend(recent.map(v => v.heartRate), 10);
  const spo2Trend = calculateTrend(recent.map(v => v.oxygenSaturation), 2);
  const tempTrend = calculateTrend(recent.map(v => v.temperature), 0.5);
  const bpTrend = calculateTrend(recent.map(v => v.bloodPressureSystolic), 10);
  const rrTrend = calculateTrend(recent.map(v => v.respiratoryRate), 3);

  const trends: string[] = [];
  if (hrTrend !== 'stable') trends.push(`Heart rate ${hrTrend}`);
  if (spo2Trend === 'decreasing') trends.push('Oxygen saturation declining');
  if (tempTrend === 'increasing') trends.push('Temperature rising');
  if (bpTrend !== 'stable') trends.push(`Blood pressure ${bpTrend}`);
  if (rrTrend !== 'stable') trends.push(`Respiratory rate ${rrTrend}`);

  return {
    heartRate: hrTrend,
    oxygenSaturation: spo2Trend,
    temperature: tempTrend,
    bloodPressure: bpTrend,
    respiratoryRate: rrTrend,
    summary: trends.length > 0 ? trends.join('. ') : 'Vital signs relatively stable',
  };
}

/**
 * Generate random vital signs for simulation/demo
 */
export function generateRandomVitals(riskLevel: RiskLevel = 'low'): VitalSigns {
  const now = new Date();

  // Base values
  let heartRate = 75;
  let systolic = 120;
  let diastolic = 80;
  let spo2 = 98;
  let temp = 36.8;
  let respRate = 16;

  // Add variation based on risk level
  const variation = {
    low: { hr: 15, bp: 15, spo2: 2, temp: 0.5, rr: 3 },
    medium: { hr: 25, bp: 25, spo2: 5, temp: 1.0, rr: 5 },
    high: { hr: 35, bp: 35, spo2: 8, temp: 1.5, rr: 8 },
    critical: { hr: 50, bp: 50, spo2: 12, temp: 2.0, rr: 12 },
  };

  const v = variation[riskLevel];
  const rand = () => (Math.random() - 0.5) * 2; // -1 to 1

  heartRate = Math.round(heartRate + rand() * v.hr);
  systolic = Math.round(systolic + rand() * v.bp);
  diastolic = Math.round(diastolic + rand() * v.bp * 0.6);
  spo2 = Math.round(Math.min(100, spo2 + rand() * v.spo2));
  temp = Math.round((temp + rand() * v.temp) * 10) / 10;
  respRate = Math.round(respRate + rand() * v.rr);

  // Ensure values are within physiological limits
  heartRate = Math.max(30, Math.min(200, heartRate));
  systolic = Math.max(60, Math.min(220, systolic));
  diastolic = Math.max(30, Math.min(130, diastolic));
  spo2 = Math.max(70, Math.min(100, spo2));
  temp = Math.max(34, Math.min(42, temp));
  respRate = Math.max(5, Math.min(45, respRate));

  return {
    heartRate,
    bloodPressureSystolic: systolic,
    bloodPressureDiastolic: diastolic,
    oxygenSaturation: spo2,
    temperature: temp,
    respiratoryRate: respRate,
    timestamp: now.toISOString(),
  };
}

/**
 * Generate vital signs history for simulation/demo
 */
export function generateVitalsHistory(count: number = 24, riskLevel: RiskLevel = 'low'): VitalSigns[] {
  const history: VitalSigns[] = [];
  const now = new Date();

  for (let i = count - 1; i >= 0; i--) {
    const timestamp = new Date(now.getTime() - i * 60 * 60 * 1000);
    const vitals = generateRandomVitals(riskLevel);
    vitals.timestamp = timestamp.toISOString();
    history.push(vitals);
  }

  return history;
}

/**
 * Format vital value with unit for display
 */
export function formatVitalWithUnit(
  vitalType: keyof typeof vitalRanges,
  value: number
): string {
  const range = vitalRanges[vitalType];
  return `${value}${range.unit}`;
}

/**
 * Get severity color for a vital sign
 */
export function getVitalSeverityColor(
  vitalType: keyof typeof vitalThresholds,
  value: number
): 'green' | 'yellow' | 'red' {
  const status = getVitalStatus(vitalType, value);
  switch (status) {
    case 'critical':
      return 'red';
    case 'warning':
      return 'yellow';
    default:
      return 'green';
  }
}

/**
 * Calculate NEWS2 (National Early Warning Score 2) - simplified version
 */
export function calculateNEWS2Score(vitals: VitalSigns): number {
  let score = 0;

  // Respiratory rate
  if (vitals.respiratoryRate <= 8) score += 3;
  else if (vitals.respiratoryRate <= 11) score += 1;
  else if (vitals.respiratoryRate <= 20) score += 0;
  else if (vitals.respiratoryRate <= 24) score += 2;
  else score += 3;

  // SpO2
  if (vitals.oxygenSaturation <= 91) score += 3;
  else if (vitals.oxygenSaturation <= 93) score += 2;
  else if (vitals.oxygenSaturation <= 95) score += 1;
  else score += 0;

  // Systolic BP
  if (vitals.bloodPressureSystolic <= 90) score += 3;
  else if (vitals.bloodPressureSystolic <= 100) score += 2;
  else if (vitals.bloodPressureSystolic <= 110) score += 1;
  else if (vitals.bloodPressureSystolic <= 219) score += 0;
  else score += 3;

  // Heart rate
  if (vitals.heartRate <= 40) score += 3;
  else if (vitals.heartRate <= 50) score += 1;
  else if (vitals.heartRate <= 90) score += 0;
  else if (vitals.heartRate <= 110) score += 1;
  else if (vitals.heartRate <= 130) score += 2;
  else score += 3;

  // Temperature
  if (vitals.temperature <= 35.0) score += 3;
  else if (vitals.temperature <= 36.0) score += 1;
  else if (vitals.temperature <= 38.0) score += 0;
  else if (vitals.temperature <= 39.0) score += 1;
  else score += 2;

  return score;
}

/**
 * Get clinical urgency based on NEWS2 score
 */
export function getNEWS2Urgency(score: number): {
  level: 'low' | 'medium' | 'high' | 'critical';
  action: string;
  frequency: string;
} {
  if (score >= 7) {
    return {
      level: 'critical',
      action: 'Emergency response - immediate clinical review',
      frequency: 'Continuous monitoring',
    };
  }
  if (score >= 5) {
    return {
      level: 'high',
      action: 'Urgent review by clinician with critical care competencies',
      frequency: 'Every 30 minutes minimum',
    };
  }
  if (score >= 1) {
    return {
      level: 'medium',
      action: 'Inform registered nurse; assess for escalation',
      frequency: 'Every 4-6 hours minimum',
    };
  }
  return {
    level: 'low',
    action: 'Continue routine monitoring',
    frequency: 'Every 12 hours minimum',
  };
}
