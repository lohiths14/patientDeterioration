/**
 * Sepsis Prediction Model
 *
 * Implements qSOFA (Quick Sequential Organ Failure Assessment) and
 * SIRS (Systemic Inflammatory Response Syndrome) scoring for early sepsis detection.
 *
 * Features:
 * - qSOFA score calculation
 * - SIRS criteria evaluation
 * - ML-enhanced risk prediction
 * - Early warning alerts
 * - Sepsis progression tracking
 */

import type { VitalSigns } from '../../../shared/schema';

export interface SepsisAssessment {
  patientId: string;
  timestamp: string;
  qSOFA: {
    score: number;
    criteria: {
      alteredMentation: boolean;
      systolicBP: boolean;
      respiratoryRate: boolean;
    };
    risk: 'low' | 'moderate' | 'high';
  };
  SIRS: {
    score: number;
    criteria: {
      temperature: boolean;
      heartRate: boolean;
      respiratoryRate: boolean;
      wbc: boolean; // White blood cell count (simulated)
    };
    meetsCriteria: boolean;
  };
  sepsisRisk: {
    probability: number;
    severity: 'none' | 'sepsis' | 'severe-sepsis' | 'septic-shock';
    confidence: number;
  };
  recommendations: Array<{
    priority: 'immediate' | 'urgent' | 'routine';
    action: string;
    rationale: string;
  }>;
  alerts: Array<{
    type: 'qSOFA' | 'SIRS' | 'sepsis-risk' | 'critical';
    severity: 'warning' | 'critical';
    message: string;
  }>;
}

export interface SepsisTrend {
  patientId: string;
  assessments: SepsisAssessment[];
  progression: 'improving' | 'stable' | 'worsening' | 'critical';
  timeToSepsis?: number; // Estimated hours to sepsis if worsening
  interventionNeeded: boolean;
}

/**
 * Sepsis Predictor Class
 *
 * Combines clinical scoring systems with ML-enhanced risk prediction
 */
export class SepsisPredictor {
  private qSOFAThreshold = 2; // ≥2 indicates high risk
  private sirsThreshold = 2; // ≥2 indicates SIRS
  private mlWeights: Map<string, number>;

  constructor() {
    this.mlWeights = this.initializeMLWeights();
  }

  /**
   * Initialize ML model weights for sepsis prediction
   */
  private initializeMLWeights(): Map<string, number> {
    const weights = new Map<string, number>();

    // Feature weights based on clinical importance
    weights.set('qSOFA', 0.35);
    weights.set('SIRS', 0.25);
    weights.set('vitals_trend', 0.20);
    weights.set('lactate', 0.10); // Simulated
    weights.set('organ_dysfunction', 0.10);

    return weights;
  }

  /**
   * Perform comprehensive sepsis assessment
   */
  async assessSepsisRisk(
    patientId: string,
    vitals: VitalSigns,
    clinicalData?: {
      mentalStatus?: 'alert' | 'confused' | 'unresponsive';
      wbcCount?: number;
      lactate?: number;
    }
  ): Promise<SepsisAssessment> {
    const timestamp = new Date().toISOString();

    // Calculate qSOFA score
    const qSOFA = this.calculateQSOFA(vitals, clinicalData?.mentalStatus);

    // Calculate SIRS criteria
    const SIRS = this.calculateSIRS(vitals, clinicalData?.wbcCount);

    // ML-enhanced sepsis risk prediction
    const sepsisRisk = this.predictSepsisRisk(qSOFA, SIRS, vitals, clinicalData);

    // Generate clinical recommendations
    const recommendations = this.generateRecommendations(qSOFA, SIRS, sepsisRisk);

    // Generate alerts
    const alerts = this.generateAlerts(qSOFA, SIRS, sepsisRisk);

    return {
      patientId,
      timestamp,
      qSOFA,
      SIRS,
      sepsisRisk,
      recommendations,
      alerts,
    };
  }

  /**
   * Calculate qSOFA (Quick SOFA) Score
   *
   * Criteria:
   * 1. Altered mental status (GCS < 15)
   * 2. Systolic BP ≤ 100 mmHg
   * 3. Respiratory rate ≥ 22/min
   *
   * Score ≥2 indicates high risk of poor outcome
   */
  private calculateQSOFA(
    vitals: VitalSigns,
    mentalStatus?: 'alert' | 'confused' | 'unresponsive'
  ): SepsisAssessment['qSOFA'] {
    const criteria = {
      alteredMentation: mentalStatus === 'confused' || mentalStatus === 'unresponsive',
      systolicBP: vitals.bloodPressureSystolic <= 100,
      respiratoryRate: vitals.respiratoryRate >= 22,
    };

    const score = Object.values(criteria).filter(Boolean).length;

    let risk: 'low' | 'moderate' | 'high' = 'low';
    if (score >= 2) {
      risk = 'high';
    } else if (score === 1) {
      risk = 'moderate';
    }

    return { score, criteria, risk };
  }

  /**
   * Calculate SIRS (Systemic Inflammatory Response Syndrome) Criteria
   *
   * Criteria (≥2 indicates SIRS):
   * 1. Temperature > 38°C or < 36°C
   * 2. Heart rate > 90 bpm
   * 3. Respiratory rate > 20/min
   * 4. WBC > 12,000 or < 4,000 cells/mm³
   */
  private calculateSIRS(
    vitals: VitalSigns,
    wbcCount?: number
  ): SepsisAssessment['SIRS'] {
    const criteria = {
      temperature: vitals.temperature > 38 || vitals.temperature < 36,
      heartRate: vitals.heartRate > 90,
      respiratoryRate: vitals.respiratoryRate > 20,
      wbc: wbcCount ? (wbcCount > 12000 || wbcCount < 4000) : false,
    };

    const score = Object.values(criteria).filter(Boolean).length;
    const meetsCriteria = score >= this.sirsThreshold;

    return { score, criteria, meetsCriteria };
  }

  /**
   * ML-Enhanced Sepsis Risk Prediction
   */
  private predictSepsisRisk(
    qSOFA: SepsisAssessment['qSOFA'],
    SIRS: SepsisAssessment['SIRS'],
    vitals: VitalSigns,
    clinicalData?: {
      mentalStatus?: string;
      wbcCount?: number;
      lactate?: number;
    }
  ): SepsisAssessment['sepsisRisk'] {
    // Feature extraction
    const features = {
      qSOFAScore: qSOFA.score / 3, // Normalize to 0-1
      sirsScore: SIRS.score / 4,
      hypotension: vitals.bloodPressureSystolic < 90 ? 1 : 0,
      tachycardia: vitals.heartRate > 100 ? 1 : 0,
      tachypnea: vitals.respiratoryRate > 24 ? 1 : 0,
      hypoxia: vitals.oxygenSaturation < 90 ? 1 : 0,
      fever: vitals.temperature > 38.3 ? 1 : 0,
      hypothermia: vitals.temperature < 36 ? 1 : 0,
      lactate: clinicalData?.lactate ? Math.min(clinicalData.lactate / 4, 1) : 0,
    };

    // Calculate weighted probability
    let probability = 0;
    probability += features.qSOFAScore * 0.25;
    probability += features.sirsScore * 0.20;
    probability += features.hypotension * 0.15;
    probability += features.hypoxia * 0.12;
    probability += features.lactate * 0.10;
    probability += features.tachycardia * 0.08;
    probability += features.tachypnea * 0.05;
    probability += features.fever * 0.03;
    probability += features.hypothermia * 0.02;

    // Add interaction effects
    if (qSOFA.score >= 2 && SIRS.meetsCriteria) {
      probability += 0.15; // High risk combination
    }

    if (features.hypotension && features.hypoxia) {
      probability += 0.10; // Organ dysfunction
    }

    // Clamp probability
    probability = Math.min(Math.max(probability, 0), 1);

    // Determine severity
    let severity: SepsisAssessment['sepsisRisk']['severity'] = 'none';
    if (probability >= 0.7) {
      severity = 'septic-shock';
    } else if (probability >= 0.5) {
      severity = 'severe-sepsis';
    } else if (probability >= 0.3) {
      severity = 'sepsis';
    }

    // Calculate confidence based on data completeness
    const dataCompleteness = clinicalData?.lactate ? 1.0 : 0.8;
    const confidence = Math.min(0.95, 0.7 + (probability * 0.2) * dataCompleteness);

    return { probability, severity, confidence };
  }

  /**
   * Generate clinical recommendations based on assessment
   */
  private generateRecommendations(
    qSOFA: SepsisAssessment['qSOFA'],
    SIRS: SepsisAssessment['SIRS'],
    sepsisRisk: SepsisAssessment['sepsisRisk']
  ): SepsisAssessment['recommendations'] {
    const recommendations: SepsisAssessment['recommendations'] = [];

    // High qSOFA score recommendations
    if (qSOFA.score >= 2) {
      recommendations.push({
        priority: 'immediate',
        action: 'Initiate Sepsis Protocol - Sepsis-3 Bundle',
        rationale: 'qSOFA score ≥2 indicates high risk of poor outcome',
      });

      recommendations.push({
        priority: 'immediate',
        action: 'Obtain blood cultures before antibiotics',
        rationale: 'Critical for identifying causative organism',
      });

      recommendations.push({
        priority: 'immediate',
        action: 'Administer broad-spectrum antibiotics within 1 hour',
        rationale: 'Each hour delay increases mortality by 7.6%',
      });

      recommendations.push({
        priority: 'immediate',
        action: 'Start fluid resuscitation (30 mL/kg crystalloid)',
        rationale: 'Restore tissue perfusion and prevent organ damage',
      });
    }

    // SIRS criteria recommendations
    if (SIRS.meetsCriteria && qSOFA.score >= 1) {
      recommendations.push({
        priority: 'urgent',
        action: 'Measure serum lactate',
        rationale: 'Lactate >2 mmol/L indicates tissue hypoperfusion',
      });

      recommendations.push({
        priority: 'urgent',
        action: 'Monitor vital signs every 30 minutes',
        rationale: 'Detect early deterioration and response to treatment',
      });
    }

    // High sepsis risk recommendations
    if (sepsisRisk.probability >= 0.5) {
      recommendations.push({
        priority: 'immediate',
        action: 'Transfer to ICU for intensive monitoring',
        rationale: 'High probability of septic shock requiring organ support',
      });

      recommendations.push({
        priority: 'immediate',
        action: 'Consider vasopressor therapy if MAP < 65 mmHg',
        rationale: 'Maintain adequate organ perfusion pressure',
      });
    }

    // Moderate risk recommendations
    if (sepsisRisk.probability >= 0.3 && sepsisRisk.probability < 0.5) {
      recommendations.push({
        priority: 'urgent',
        action: 'Notify attending physician immediately',
        rationale: 'Early clinical review may prevent progression',
      });

      recommendations.push({
        priority: 'urgent',
        action: 'Perform complete metabolic panel and CBC',
        rationale: 'Assess organ function and inflammatory markers',
      });
    }

    // Low but present risk
    if (qSOFA.score === 1 || SIRS.score >= 2) {
      recommendations.push({
        priority: 'routine',
        action: 'Increase monitoring frequency',
        rationale: 'Watch for progression of early sepsis signs',
      });

      recommendations.push({
        priority: 'routine',
        action: 'Review for infection source',
        rationale: 'Identify and treat underlying cause',
      });
    }

    return recommendations;
  }

  /**
   * Generate alerts based on assessment
   */
  private generateAlerts(
    qSOFA: SepsisAssessment['qSOFA'],
    SIRS: SepsisAssessment['SIRS'],
    sepsisRisk: SepsisAssessment['sepsisRisk']
  ): SepsisAssessment['alerts'] {
    const alerts: SepsisAssessment['alerts'] = [];

    // Critical qSOFA
    if (qSOFA.score >= 2) {
      alerts.push({
        type: 'qSOFA',
        severity: 'critical',
        message: `CRITICAL: qSOFA Score ${qSOFA.score}/3 - High risk of sepsis and poor outcome. Initiate sepsis protocol immediately.`,
      });
    }

    // SIRS alert
    if (SIRS.meetsCriteria) {
      alerts.push({
        type: 'SIRS',
        severity: qSOFA.score >= 1 ? 'critical' : 'warning',
        message: `SIRS Criteria Met (${SIRS.score}/4) - Systemic inflammatory response detected. Monitor for infection.`,
      });
    }

    // Sepsis risk alerts
    if (sepsisRisk.severity === 'septic-shock') {
      alerts.push({
        type: 'critical',
        severity: 'critical',
        message: `CRITICAL: High probability of SEPTIC SHOCK (${Math.round(sepsisRisk.probability * 100)}%). Immediate ICU transfer and aggressive intervention required.`,
      });
    } else if (sepsisRisk.severity === 'severe-sepsis') {
      alerts.push({
        type: 'sepsis-risk',
        severity: 'critical',
        message: `CRITICAL: Severe sepsis likely (${Math.round(sepsisRisk.probability * 100)}% risk). Start sepsis bundle immediately.`,
      });
    } else if (sepsisRisk.severity === 'sepsis') {
      alerts.push({
        type: 'sepsis-risk',
        severity: 'warning',
        message: `WARNING: Sepsis suspected (${Math.round(sepsisRisk.probability * 100)}% risk). Close monitoring and early intervention recommended.`,
      });
    }

    // Early warning if moderate qSOFA
    if (qSOFA.score === 1 && SIRS.score >= 2) {
      alerts.push({
        type: 'qSOFA',
        severity: 'warning',
        message: 'Early warning: Combined qSOFA and SIRS criteria suggest developing sepsis. Increase vigilance.',
      });
    }

    return alerts;
  }

  /**
   * Track sepsis progression over time
   */
  async trackProgression(
    patientId: string,
    assessments: SepsisAssessment[]
  ): Promise<SepsisTrend> {
    if (assessments.length < 2) {
      return {
        patientId,
        assessments,
        progression: 'stable',
        interventionNeeded: assessments[0]?.qSOFA.score >= 2 || false,
      };
    }

    // Sort by timestamp
    const sorted = [...assessments].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    // Analyze trends
    const recent = sorted.slice(-3);
    const qSOFATrend = this.analyzeTrend(recent.map(a => a.qSOFA.score));
    const riskTrend = this.analyzeTrend(recent.map(a => a.sepsisRisk.probability));

    // Determine progression
    let progression: SepsisTrend['progression'] = 'stable';
    let timeToSepsis: number | undefined;

    if (qSOFATrend > 0.3 || riskTrend > 0.1) {
      progression = 'worsening';
      // Estimate time to critical sepsis
      if (riskTrend > 0) {
        const currentRisk = recent[recent.length - 1].sepsisRisk.probability;
        const hoursElapsed = (
          new Date(recent[recent.length - 1].timestamp).getTime() -
          new Date(recent[0].timestamp).getTime()
        ) / (1000 * 60 * 60);
        timeToSepsis = ((0.7 - currentRisk) / riskTrend) * hoursElapsed;
      }
    } else if (qSOFATrend < -0.3 || riskTrend < -0.1) {
      progression = 'improving';
    }

    // Check if critical
    const latestAssessment = sorted[sorted.length - 1];
    if (latestAssessment.qSOFA.score >= 3 || latestAssessment.sepsisRisk.probability >= 0.7) {
      progression = 'critical';
    }

    const interventionNeeded =
      progression === 'worsening' ||
      progression === 'critical' ||
      latestAssessment.qSOFA.score >= 2;

    return {
      patientId,
      assessments: sorted,
      progression,
      timeToSepsis,
      interventionNeeded,
    };
  }

  /**
   * Analyze trend in a series of values
   */
  private analyzeTrend(values: number[]): number {
    if (values.length < 2) return 0;

    const n = values.length;
    const indices = Array.from({ length: n }, (_, i) => i);
    const meanX = indices.reduce((a, b) => a + b, 0) / n;
    const meanY = values.reduce((a, b) => a + b, 0) / n;

    let numerator = 0;
    let denominator = 0;

    for (let i = 0; i < n; i++) {
      numerator += (indices[i] - meanX) * (values[i] - meanY);
      denominator += Math.pow(indices[i] - meanX, 2);
    }

    return denominator === 0 ? 0 : numerator / denominator;
  }

  /**
   * Get sepsis bundle checklist
   */
  getSepsisBundleChecklist(): Array<{
    item: string;
    timeframe: string;
    critical: boolean;
  }> {
    return [
      {
        item: 'Measure lactate level',
        timeframe: 'Within 1 hour',
        critical: true,
      },
      {
        item: 'Obtain blood cultures before antibiotics',
        timeframe: 'Within 1 hour',
        critical: true,
      },
      {
        item: 'Administer broad-spectrum antibiotics',
        timeframe: 'Within 1 hour',
        critical: true,
      },
      {
        item: 'Begin rapid fluid resuscitation (30 mL/kg)',
        timeframe: 'Within 3 hours',
        critical: true,
      },
      {
        item: 'Apply vasopressors if hypotensive during/after fluid resuscitation',
        timeframe: 'Within 3 hours',
        critical: true,
      },
      {
        item: 'Remeasure lactate if initially elevated',
        timeframe: 'Within 6 hours',
        critical: false,
      },
    ];
  }
}

// Export singleton instance
export const sepsisPredictor = new SepsisPredictor();
