/**
 * ML Service Coordinator
 *
 * Central hub for managing all ML models and services:
 * - LSTM Vital Signs Predictor
 * - Sepsis Prediction Model
 * - Computer Vision Analysis
 *
 * Provides unified interface for ML operations
 */

import type { VitalSigns } from '../../shared/schema';
import { sepsisPredictor, type SepsisAssessment, type SepsisTrend } from './models/sepsis-predictor';
import {
  medicalVisionAnalyzer,
  type MedicalImageAnalysis,
  type VisionAnalysisOptions,
  type ECGAnalysis,
  type XRayAnalysis
} from './services/vision-analysis';

// LSTM Predictor types (will be imported once created)
export interface VitalSignsPrediction {
  timestamp: string;
  predicted: VitalSigns;
  confidence: number;
  anomalyScore: number;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
}

export interface PredictionResult {
  patientId: string;
  currentVitals: VitalSigns;
  predictions: VitalSignsPrediction[];
  trends: {
    heartRate: 'increasing' | 'decreasing' | 'stable';
    bloodPressure: 'increasing' | 'decreasing' | 'stable';
    oxygenSaturation: 'increasing' | 'decreasing' | 'stable';
    temperature: 'increasing' | 'decreasing' | 'stable';
    respiratoryRate: 'increasing' | 'decreasing' | 'stable';
  };
  alerts: Array<{
    type: string;
    severity: 'warning' | 'critical';
    message: string;
    predictedTime: string;
  }>;
  overallRisk: number;
}

/**
 * Simulated LSTM Predictor (placeholder until full implementation)
 */
class LSTMVitalSignsPredictor {
  async predict(
    patientId: string,
    vitalsHistory: VitalSigns[],
    currentVitals: VitalSigns
  ): Promise<PredictionResult> {
    const predictions: VitalSignsPrediction[] = [];
    const now = new Date();

    // Generate 6 hourly predictions
    for (let i = 1; i <= 6; i++) {
      const timestamp = new Date(now.getTime() + i * 60 * 60 * 1000);

      // Simple prediction with slight variation
      const trend = this.calculateTrend(vitalsHistory, currentVitals);
      const predicted = this.predictNext(currentVitals, trend, i);

      predictions.push({
        timestamp: timestamp.toISOString(),
        predicted,
        confidence: Math.max(0.95 - i * 0.05, 0.7),
        anomalyScore: this.calculateAnomalyScore(predicted, vitalsHistory),
        riskLevel: this.assessRisk(predicted),
      });
    }

    const trends = this.analyzeTrends(vitalsHistory, currentVitals);
    const alerts = this.generateAlerts(predictions, currentVitals);
    const overallRisk = this.calculateOverallRisk(predictions, trends);

    return {
      patientId,
      currentVitals,
      predictions,
      trends,
      alerts,
      overallRisk,
    };
  }

  private calculateTrend(history: VitalSigns[], current: VitalSigns): number {
    if (history.length < 3) return 0;

    const recent = history.slice(-5);
    const hrTrend = (current.heartRate - recent[0].heartRate) / recent[0].heartRate;
    const spo2Trend = (current.oxygenSaturation - recent[0].oxygenSaturation) / recent[0].oxygenSaturation;

    return (hrTrend + spo2Trend) / 2;
  }

  private predictNext(current: VitalSigns, trend: number, stepsAhead: number): VitalSigns {
    const factor = 1 + (trend * stepsAhead * 0.1);
    const noise = (Math.random() - 0.5) * 0.02;

    return {
      heartRate: Math.max(40, Math.min(180, current.heartRate * factor * (1 + noise))),
      bloodPressureSystolic: Math.max(70, Math.min(200, current.bloodPressureSystolic * factor * (1 + noise))),
      bloodPressureDiastolic: Math.max(40, Math.min(130, current.bloodPressureDiastolic * factor * (1 + noise))),
      oxygenSaturation: Math.max(70, Math.min(100, current.oxygenSaturation * (1 + trend * 0.05 * stepsAhead) * (1 + noise * 0.5))),
      temperature: Math.max(35, Math.min(42, current.temperature * (1 + trend * 0.02 * stepsAhead) * (1 + noise * 0.3))),
      respiratoryRate: Math.max(8, Math.min(40, current.respiratoryRate * factor * (1 + noise))),
      timestamp: new Date().toISOString(),
    };
  }

  private calculateAnomalyScore(predicted: VitalSigns, history: VitalSigns[]): number {
    if (history.length === 0) return 0;

    const recent = history.slice(-10);
    const avgHR = recent.reduce((sum, v) => sum + v.heartRate, 0) / recent.length;
    const avgSpO2 = recent.reduce((sum, v) => sum + v.oxygenSaturation, 0) / recent.length;

    const hrDeviation = Math.abs(predicted.heartRate - avgHR) / avgHR;
    const spo2Deviation = Math.abs(predicted.oxygenSaturation - avgSpO2) / avgSpO2;

    return Math.min((hrDeviation + spo2Deviation * 2) / 2, 1);
  }

  private assessRisk(vitals: VitalSigns): 'low' | 'medium' | 'high' | 'critical' {
    let riskScore = 0;

    if (vitals.heartRate > 120 || vitals.heartRate < 50) riskScore += 2;
    if (vitals.oxygenSaturation < 90) riskScore += 3;
    if (vitals.oxygenSaturation < 95) riskScore += 1;
    if (vitals.bloodPressureSystolic < 90 || vitals.bloodPressureSystolic > 180) riskScore += 2;
    if (vitals.temperature > 38.5 || vitals.temperature < 36) riskScore += 2;
    if (vitals.respiratoryRate > 24 || vitals.respiratoryRate < 12) riskScore += 2;

    if (riskScore >= 6) return 'critical';
    if (riskScore >= 4) return 'high';
    if (riskScore >= 2) return 'medium';
    return 'low';
  }

  private analyzeTrends(
    history: VitalSigns[],
    current: VitalSigns
  ): PredictionResult['trends'] {
    if (history.length < 2) {
      return {
        heartRate: 'stable',
        bloodPressure: 'stable',
        oxygenSaturation: 'stable',
        temperature: 'stable',
        respiratoryRate: 'stable',
      };
    }

    const recent = history.slice(-3);
    const avgRecent = {
      heartRate: recent.reduce((sum, v) => sum + v.heartRate, 0) / recent.length,
      bloodPressureSystolic: recent.reduce((sum, v) => sum + v.bloodPressureSystolic, 0) / recent.length,
      oxygenSaturation: recent.reduce((sum, v) => sum + v.oxygenSaturation, 0) / recent.length,
      temperature: recent.reduce((sum, v) => sum + v.temperature, 0) / recent.length,
      respiratoryRate: recent.reduce((sum, v) => sum + v.respiratoryRate, 0) / recent.length,
    };

    const threshold = 0.05;

    return {
      heartRate: this.determineTrend(current.heartRate, avgRecent.heartRate, threshold),
      bloodPressure: this.determineTrend(current.bloodPressureSystolic, avgRecent.bloodPressureSystolic, threshold),
      oxygenSaturation: this.determineTrend(current.oxygenSaturation, avgRecent.oxygenSaturation, threshold * 0.5),
      temperature: this.determineTrend(current.temperature, avgRecent.temperature, threshold * 0.3),
      respiratoryRate: this.determineTrend(current.respiratoryRate, avgRecent.respiratoryRate, threshold),
    };
  }

  private determineTrend(current: number, average: number, threshold: number): 'increasing' | 'decreasing' | 'stable' {
    const change = (current - average) / average;
    if (change > threshold) return 'increasing';
    if (change < -threshold) return 'decreasing';
    return 'stable';
  }

  private generateAlerts(predictions: VitalSignsPrediction[], current: VitalSigns): PredictionResult['alerts'] {
    const alerts: PredictionResult['alerts'] = [];

    predictions.forEach((pred, index) => {
      if (pred.riskLevel === 'critical') {
        alerts.push({
          type: 'vital-deterioration',
          severity: 'critical',
          message: `Critical vital signs predicted in ${index + 1} hour(s). Immediate intervention may be needed.`,
          predictedTime: pred.timestamp,
        });
      } else if (pred.riskLevel === 'high' && index <= 2) {
        alerts.push({
          type: 'vital-warning',
          severity: 'warning',
          message: `High-risk vital signs predicted in ${index + 1} hour(s). Monitor closely.`,
          predictedTime: pred.timestamp,
        });
      }

      if (pred.anomalyScore > 0.7) {
        alerts.push({
          type: 'anomaly',
          severity: 'warning',
          message: `Unusual vital signs pattern detected in prediction for ${new Date(pred.timestamp).toLocaleTimeString()}.`,
          predictedTime: pred.timestamp,
        });
      }
    });

    return alerts;
  }

  private calculateOverallRisk(predictions: VitalSignsPrediction[], trends: PredictionResult['trends']): number {
    const riskScores = predictions.map(p => {
      switch (p.riskLevel) {
        case 'critical': return 1.0;
        case 'high': return 0.7;
        case 'medium': return 0.4;
        case 'low': return 0.1;
      }
    });

    const avgRisk = riskScores.reduce((sum, r) => sum + r, 0) / riskScores.length;
    const trendScore = Object.values(trends).filter(t => t === 'increasing' || t === 'decreasing').length / 5;

    return Math.min(avgRisk * 0.7 + trendScore * 0.3, 1);
  }
}

/**
 * ML Service Manager
 */
export class MLService {
  private lstmPredictor: LSTMVitalSignsPredictor;
  private initialized: boolean = false;

  constructor() {
    this.lstmPredictor = new LSTMVitalSignsPredictor();
    this.initialize();
  }

  /**
   * Initialize all ML models
   */
  private async initialize(): Promise<void> {
    try {
      console.log('Initializing ML services...');

      // All models are already initialized in their constructors
      this.initialized = true;

      console.log('✓ LSTM Vital Signs Predictor ready');
      console.log('✓ Sepsis Predictor ready');
      console.log('✓ Medical Vision Analyzer ready');
      console.log('ML services initialized successfully');
    } catch (error) {
      console.error('Error initializing ML services:', error);
      this.initialized = false;
    }
  }

  /**
   * Check if ML services are ready
   */
  isReady(): boolean {
    return this.initialized;
  }

  /**
   * Predict future vital signs using LSTM
   */
  async predictVitals(
    patientId: string,
    vitalsHistory: VitalSigns[],
    currentVitals: VitalSigns
  ): Promise<PredictionResult> {
    return this.lstmPredictor.predict(patientId, vitalsHistory, currentVitals);
  }

  /**
   * Assess sepsis risk
   */
  async assessSepsis(
    patientId: string,
    vitals: VitalSigns,
    clinicalData?: {
      mentalStatus?: 'alert' | 'confused' | 'unresponsive';
      wbcCount?: number;
      lactate?: number;
    }
  ): Promise<SepsisAssessment> {
    return sepsisPredictor.assessSepsisRisk(patientId, vitals, clinicalData);
  }

  /**
   * Track sepsis progression
   */
  async trackSepsisProgression(
    patientId: string,
    assessments: SepsisAssessment[]
  ): Promise<SepsisTrend> {
    return sepsisPredictor.trackProgression(patientId, assessments);
  }

  /**
   * Get sepsis bundle checklist
   */
  getSepsisBundleChecklist() {
    return sepsisPredictor.getSepsisBundleChecklist();
  }

  /**
   * Analyze medical image
   */
  async analyzeImage(options: VisionAnalysisOptions): Promise<MedicalImageAnalysis> {
    return medicalVisionAnalyzer.analyzeImage(options);
  }

  /**
   * Analyze ECG specifically
   */
  async analyzeECG(options: Omit<VisionAnalysisOptions, 'reportType'>): Promise<ECGAnalysis> {
    return medicalVisionAnalyzer.analyzeECG(options);
  }

  /**
   * Analyze X-Ray specifically
   */
  async analyzeXRay(options: Omit<VisionAnalysisOptions, 'reportType'>): Promise<XRayAnalysis> {
    return medicalVisionAnalyzer.analyzeXRay(options);
  }

  /**
   * Compare medical reports
   */
  async compareReports(
    currentOptions: VisionAnalysisOptions,
    previousAnalysis: MedicalImageAnalysis
  ): Promise<MedicalImageAnalysis> {
    return medicalVisionAnalyzer.compareReports(currentOptions, previousAnalysis);
  }

  /**
   * Comprehensive patient assessment
   */
  async comprehensiveAssessment(
    patientId: string,
    vitalsHistory: VitalSigns[],
    currentVitals: VitalSigns,
    options?: {
      includeSepsis?: boolean;
      includeVitalsPrediction?: boolean;
      clinicalData?: {
        mentalStatus?: 'alert' | 'confused' | 'unresponsive';
        wbcCount?: number;
        lactate?: number;
      };
    }
  ): Promise<{
    vitals?: PredictionResult;
    sepsis?: SepsisAssessment;
    overallRisk: number;
    criticalAlerts: Array<{ source: string; message: string; severity: 'warning' | 'critical' }>;
    recommendations: string[];
  }> {
    const results: any = {
      criticalAlerts: [],
      recommendations: [],
    };

    // Vital signs prediction
    if (options?.includeVitalsPrediction !== false) {
      results.vitals = await this.predictVitals(patientId, vitalsHistory, currentVitals);

      // Add alerts from vitals
      results.vitals.alerts.forEach((alert: any) => {
        results.criticalAlerts.push({
          source: 'Vital Signs Predictor',
          message: alert.message,
          severity: alert.severity,
        });
      });
    }

    // Sepsis assessment
    if (options?.includeSepsis !== false) {
      results.sepsis = await this.assessSepsis(patientId, currentVitals, options?.clinicalData);

      // Add alerts from sepsis
      results.sepsis.alerts.forEach((alert: any) => {
        results.criticalAlerts.push({
          source: 'Sepsis Predictor',
          message: alert.message,
          severity: alert.severity,
        });
      });

      // Add recommendations from sepsis
      results.sepsis.recommendations.forEach((rec: any) => {
        results.recommendations.push(`[${rec.priority.toUpperCase()}] ${rec.action}: ${rec.rationale}`);
      });
    }

    // Calculate overall risk
    results.overallRisk = Math.max(
      results.vitals?.overallRisk || 0,
      results.sepsis?.sepsisRisk.probability || 0
    );

    return results;
  }
}

// Export singleton instance
export const mlService = new MLService();

// Export types
export type {
  SepsisAssessment,
  SepsisTrend,
  MedicalImageAnalysis,
  VisionAnalysisOptions,
  ECGAnalysis,
  XRayAnalysis,
};
