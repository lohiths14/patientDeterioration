/**
 * Analytics Service
 *
 * Tracks and analyzes:
 * - Predictive model accuracy
 * - Patient outcomes
 * - Alert response times
 * - System performance metrics
 * - Clinical decision support effectiveness
 */

import type { VitalSigns } from "../../shared/schema";

/**
 * Prediction Accuracy Metrics
 */
export interface PredictionAccuracyMetric {
  predictionId: string;
  patientId: string;
  timestamp: string;
  predictedRisk: "low" | "medium" | "high" | "critical";
  actualOutcome: "stable" | "deteriorated" | "improved" | "critical-event";
  predictionHorizon: number; // hours ahead
  accuracy: number; // 0-1
  truePositive: boolean;
  falsePositive: boolean;
  trueNegative: boolean;
  falseNegative: boolean;
}

/**
 * Alert Metrics
 */
export interface AlertMetric {
  alertId: string;
  patientId: string;
  timestamp: string;
  type: string;
  severity: "warning" | "critical";
  acknowledgedAt?: string;
  resolvedAt?: string;
  responseTime?: number; // seconds
  actionTaken?: string;
  outcome: "prevented" | "managed" | "escalated" | "false-alarm";
}

/**
 * Patient Outcome
 */
export interface PatientOutcome {
  patientId: string;
  admissionDate: string;
  dischargeDate?: string;
  initialRiskLevel: "low" | "medium" | "high" | "critical";
  finalRiskLevel: "low" | "medium" | "high" | "critical";
  criticalEvents: number;
  totalAlerts: number;
  interventions: number;
  outcome: "recovered" | "stable" | "transferred" | "deceased";
  lengthOfStay: number; // days
}

/**
 * System Performance Metrics
 */
export interface SystemPerformanceMetric {
  timestamp: string;
  averageResponseTime: number; // ms
  totalRequests: number;
  errorRate: number;
  predictionLatency: number; // ms
  cacheHitRate: number;
  activeUsers: number;
  activeSessions: number;
}

/**
 * Clinical Decision Support Metrics
 */
export interface CDSMetric {
  timestamp: string;
  recommendationsProvided: number;
  recommendationsFollowed: number;
  protocolsActivated: number;
  averageDecisionTime: number; // seconds
  userSatisfactionScore: number; // 1-5
}

/**
 * Analytics Summary
 */
export interface AnalyticsSummary {
  period: {
    start: string;
    end: string;
  };
  predictions: {
    total: number;
    accuracy: number;
    precision: number;
    recall: number;
    f1Score: number;
    truePositives: number;
    falsePositives: number;
    trueNegatives: number;
    falseNegatives: number;
  };
  alerts: {
    total: number;
    averageResponseTime: number;
    preventedEvents: number;
    falseAlarms: number;
    falseAlarmRate: number;
  };
  outcomes: {
    totalPatients: number;
    recovered: number;
    stable: number;
    transferred: number;
    deceased: number;
    averageLengthOfStay: number;
  };
  system: {
    uptime: number;
    averageLatency: number;
    errorRate: number;
    cacheEfficiency: number;
  };
}

/**
 * Analytics Service Class
 */
export class AnalyticsService {
  private predictionMetrics: PredictionAccuracyMetric[] = [];
  private alertMetrics: AlertMetric[] = [];
  private patientOutcomes: PatientOutcome[] = [];
  private systemMetrics: SystemPerformanceMetric[] = [];
  private cdsMetrics: CDSMetric[] = [];
  private maxStoredMetrics = 10000;

  /**
   * Record prediction accuracy
   */
  recordPrediction(metric: PredictionAccuracyMetric): void {
    this.predictionMetrics.push(metric);
    this.enforceStorageLimit(this.predictionMetrics);
  }

  /**
   * Record alert metric
   */
  recordAlert(metric: AlertMetric): void {
    this.alertMetrics.push(metric);
    this.enforceStorageLimit(this.alertMetrics);
  }

  /**
   * Record patient outcome
   */
  recordOutcome(outcome: PatientOutcome): void {
    this.patientOutcomes.push(outcome);
    this.enforceStorageLimit(this.patientOutcomes);
  }

  /**
   * Record system performance
   */
  recordSystemMetric(metric: SystemPerformanceMetric): void {
    this.systemMetrics.push(metric);
    this.enforceStorageLimit(this.systemMetrics);
  }

  /**
   * Record clinical decision support metric
   */
  recordCDSMetric(metric: CDSMetric): void {
    this.cdsMetrics.push(metric);
    this.enforceStorageLimit(this.cdsMetrics);
  }

  /**
   * Enforce storage limit for metrics arrays
   */
  private enforceStorageLimit(array: any[]): void {
    if (array.length > this.maxStoredMetrics) {
      array.splice(0, array.length - this.maxStoredMetrics);
    }
  }

  /**
   * Calculate prediction accuracy metrics
   */
  getPredictionAccuracy(
    startDate?: Date,
    endDate?: Date
  ): {
    accuracy: number;
    precision: number;
    recall: number;
    f1Score: number;
    total: number;
    truePositives: number;
    falsePositives: number;
    trueNegatives: number;
    falseNegatives: number;
  } {
    const filtered = this.filterByDateRange(this.predictionMetrics, startDate, endDate);

    const tp = filtered.filter((m) => m.truePositive).length;
    const fp = filtered.filter((m) => m.falsePositive).length;
    const tn = filtered.filter((m) => m.trueNegative).length;
    const fn = filtered.filter((m) => m.falseNegative).length;

    const total = tp + fp + tn + fn;
    const accuracy = total > 0 ? (tp + tn) / total : 0;
    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1Score = precision + recall > 0 ? (2 * (precision * recall)) / (precision + recall) : 0;

    return {
      accuracy,
      precision,
      recall,
      f1Score,
      total,
      truePositives: tp,
      falsePositives: fp,
      trueNegatives: tn,
      falseNegatives: fn,
    };
  }

  /**
   * Get alert response metrics
   */
  getAlertMetrics(
    startDate?: Date,
    endDate?: Date
  ): {
    total: number;
    averageResponseTime: number;
    preventedEvents: number;
    managedEvents: number;
    falseAlarms: number;
    falseAlarmRate: number;
    escalations: number;
  } {
    const filtered = this.filterByDateRange(this.alertMetrics, startDate, endDate);

    const responseTimes = filtered
      .filter((m) => m.responseTime !== undefined)
      .map((m) => m.responseTime!);

    const averageResponseTime =
      responseTimes.length > 0
        ? responseTimes.reduce((sum, t) => sum + t, 0) / responseTimes.length
        : 0;

    const preventedEvents = filtered.filter((m) => m.outcome === "prevented").length;
    const managedEvents = filtered.filter((m) => m.outcome === "managed").length;
    const falseAlarms = filtered.filter((m) => m.outcome === "false-alarm").length;
    const escalations = filtered.filter((m) => m.outcome === "escalated").length;

    const falseAlarmRate = filtered.length > 0 ? falseAlarms / filtered.length : 0;

    return {
      total: filtered.length,
      averageResponseTime,
      preventedEvents,
      managedEvents,
      falseAlarms,
      falseAlarmRate,
      escalations,
    };
  }

  /**
   * Get patient outcome statistics
   */
  getOutcomeStatistics(
    startDate?: Date,
    endDate?: Date
  ): {
    totalPatients: number;
    recovered: number;
    stable: number;
    transferred: number;
    deceased: number;
    averageLengthOfStay: number;
    averageInitialRisk: number;
    averageFinalRisk: number;
    totalCriticalEvents: number;
    averageCriticalEventsPerPatient: number;
  } {
    const filtered = this.filterByDateRange<PatientOutcome>(
      this.patientOutcomes,
      startDate,
      endDate,
      (outcome: PatientOutcome) => new Date(outcome.admissionDate)
    );

    const outcomes = {
      recovered: filtered.filter((o: PatientOutcome) => o.outcome === "recovered").length,
      stable: filtered.filter((o: PatientOutcome) => o.outcome === "stable").length,
      transferred: filtered.filter((o: PatientOutcome) => o.outcome === "transferred").length,
      deceased: filtered.filter((o: PatientOutcome) => o.outcome === "deceased").length,
    };

    const avgLengthOfStay =
      filtered.length > 0
        ? filtered.reduce((sum: number, o: PatientOutcome) => sum + o.lengthOfStay, 0) /
          filtered.length
        : 0;

    const totalCriticalEvents = filtered.reduce(
      (sum: number, o: PatientOutcome) => sum + o.criticalEvents,
      0
    );

    const riskLevels: Record<string, number> = { low: 0, medium: 1, high: 2, critical: 3 };
    const avgInitialRisk =
      filtered.length > 0
        ? filtered.reduce(
            (sum: number, o: PatientOutcome) => sum + riskLevels[o.initialRiskLevel],
            0
          ) / filtered.length
        : 0;

    const avgFinalRisk =
      filtered.length > 0
        ? filtered.reduce(
            (sum: number, o: PatientOutcome) => sum + riskLevels[o.finalRiskLevel],
            0
          ) / filtered.length
        : 0;

    return {
      totalPatients: filtered.length,
      ...outcomes,
      averageLengthOfStay: avgLengthOfStay,
      averageInitialRisk: avgInitialRisk,
      averageFinalRisk: avgFinalRisk,
      totalCriticalEvents,
      averageCriticalEventsPerPatient:
        filtered.length > 0 ? totalCriticalEvents / filtered.length : 0,
    };
  }

  /**
   * Get system performance metrics
   */
  getSystemPerformance(
    startDate?: Date,
    endDate?: Date
  ): {
    averageResponseTime: number;
    averagePredictionLatency: number;
    averageCacheHitRate: number;
    averageErrorRate: number;
    totalRequests: number;
    peakUsers: number;
  } {
    const filtered = this.filterByDateRange(this.systemMetrics, startDate, endDate);

    if (filtered.length === 0) {
      return {
        averageResponseTime: 0,
        averagePredictionLatency: 0,
        averageCacheHitRate: 0,
        averageErrorRate: 0,
        totalRequests: 0,
        peakUsers: 0,
      };
    }

    const avgResponseTime =
      filtered.reduce((sum, m) => sum + m.averageResponseTime, 0) / filtered.length;
    const avgPredictionLatency =
      filtered.reduce((sum, m) => sum + m.predictionLatency, 0) / filtered.length;
    const avgCacheHitRate = filtered.reduce((sum, m) => sum + m.cacheHitRate, 0) / filtered.length;
    const avgErrorRate = filtered.reduce((sum, m) => sum + m.errorRate, 0) / filtered.length;
    const totalRequests = filtered.reduce((sum, m) => sum + m.totalRequests, 0);
    const peakUsers = Math.max(...filtered.map((m) => m.activeUsers));

    return {
      averageResponseTime: avgResponseTime,
      averagePredictionLatency: avgPredictionLatency,
      averageCacheHitRate: avgCacheHitRate,
      averageErrorRate: avgErrorRate,
      totalRequests,
      peakUsers,
    };
  }

  /**
   * Get clinical decision support metrics
   */
  getCDSMetrics(
    startDate?: Date,
    endDate?: Date
  ): {
    totalRecommendations: number;
    followRate: number;
    protocolsActivated: number;
    averageDecisionTime: number;
    averageSatisfactionScore: number;
  } {
    const filtered = this.filterByDateRange(this.cdsMetrics, startDate, endDate);

    if (filtered.length === 0) {
      return {
        totalRecommendations: 0,
        followRate: 0,
        protocolsActivated: 0,
        averageDecisionTime: 0,
        averageSatisfactionScore: 0,
      };
    }

    const totalRecommendations = filtered.reduce((sum, m) => sum + m.recommendationsProvided, 0);
    const totalFollowed = filtered.reduce((sum, m) => sum + m.recommendationsFollowed, 0);
    const followRate = totalRecommendations > 0 ? totalFollowed / totalRecommendations : 0;
    const protocolsActivated = filtered.reduce((sum, m) => sum + m.protocolsActivated, 0);
    const avgDecisionTime =
      filtered.reduce((sum, m) => sum + m.averageDecisionTime, 0) / filtered.length;
    const avgSatisfaction =
      filtered.reduce((sum, m) => sum + m.userSatisfactionScore, 0) / filtered.length;

    return {
      totalRecommendations,
      followRate,
      protocolsActivated,
      averageDecisionTime: avgDecisionTime,
      averageSatisfactionScore: avgSatisfaction,
    };
  }

  /**
   * Get comprehensive analytics summary
   */
  getSummary(startDate?: Date, endDate?: Date): AnalyticsSummary {
    const predictionMetrics = this.getPredictionAccuracy(startDate, endDate);
    const alertMetrics = this.getAlertMetrics(startDate, endDate);
    const outcomeStats = this.getOutcomeStatistics(startDate, endDate);
    const systemPerf = this.getSystemPerformance(startDate, endDate);

    return {
      period: {
        start: startDate?.toISOString() || new Date(0).toISOString(),
        end: endDate?.toISOString() || new Date().toISOString(),
      },
      predictions: {
        total: predictionMetrics.total,
        accuracy: predictionMetrics.accuracy,
        precision: predictionMetrics.precision,
        recall: predictionMetrics.recall,
        f1Score: predictionMetrics.f1Score,
        truePositives: predictionMetrics.truePositives,
        falsePositives: predictionMetrics.falsePositives,
        trueNegatives: predictionMetrics.trueNegatives,
        falseNegatives: predictionMetrics.falseNegatives,
      },
      alerts: {
        total: alertMetrics.total,
        averageResponseTime: alertMetrics.averageResponseTime,
        preventedEvents: alertMetrics.preventedEvents,
        falseAlarms: alertMetrics.falseAlarms,
        falseAlarmRate: alertMetrics.falseAlarmRate,
      },
      outcomes: {
        totalPatients: outcomeStats.totalPatients,
        recovered: outcomeStats.recovered,
        stable: outcomeStats.stable,
        transferred: outcomeStats.transferred,
        deceased: outcomeStats.deceased,
        averageLengthOfStay: outcomeStats.averageLengthOfStay,
      },
      system: {
        uptime: 99.9, // Placeholder - would be calculated from actual uptime monitoring
        averageLatency: systemPerf.averageResponseTime,
        errorRate: systemPerf.averageErrorRate,
        cacheEfficiency: systemPerf.averageCacheHitRate,
      },
    };
  }

  /**
   * Get trend data for visualizations
   */
  getTrendData(
    metricType: "predictions" | "alerts" | "outcomes",
    startDate?: Date,
    endDate?: Date,
    interval: "hour" | "day" | "week" = "day"
  ): Array<{ timestamp: string; value: number }> {
    const data: any[] =
      metricType === "predictions"
        ? this.predictionMetrics
        : metricType === "alerts"
          ? this.alertMetrics
          : this.patientOutcomes;

    const filtered = this.filterByDateRange(data, startDate, endDate);

    // Group by interval
    const grouped = new Map<string, number>();

    filtered.forEach((item) => {
      const date = new Date(item.timestamp || item.admissionDate);
      const key = this.getIntervalKey(date, interval);
      grouped.set(key, (grouped.get(key) || 0) + 1);
    });

    return Array.from(grouped.entries())
      .map(([timestamp, value]) => ({ timestamp, value }))
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }

  /**
   * Get accuracy trend over time
   */
  getAccuracyTrend(
    startDate?: Date,
    endDate?: Date,
    interval: "hour" | "day" | "week" = "day"
  ): Array<{ timestamp: string; accuracy: number; count: number }> {
    const filtered = this.filterByDateRange(this.predictionMetrics, startDate, endDate);

    const grouped = new Map<string, PredictionAccuracyMetric[]>();

    filtered.forEach((metric) => {
      const date = new Date(metric.timestamp);
      const key = this.getIntervalKey(date, interval);
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key)!.push(metric);
    });

    return Array.from(grouped.entries())
      .map(([timestamp, metrics]) => {
        const tp = metrics.filter((m) => m.truePositive).length;
        const tn = metrics.filter((m) => m.trueNegative).length;
        const total = metrics.length;
        const accuracy = total > 0 ? (tp + tn) / total : 0;

        return { timestamp, accuracy, count: total };
      })
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }

  /**
   * Filter items by date range
   */
  private filterByDateRange<T extends { timestamp?: string; admissionDate?: string }>(
    items: T[],
    startDate?: Date,
    endDate?: Date,
    dateExtractor?: (item: T) => Date
  ): T[] {
    return items.filter((item: T) => {
      const itemDate = dateExtractor
        ? dateExtractor(item)
        : new Date(item.timestamp || item.admissionDate || Date.now());

      if (startDate && itemDate < startDate) return false;
      if (endDate && itemDate > endDate) return false;
      return true;
    });
  }

  /**
   * Get interval key for grouping
   */
  private getIntervalKey(date: Date, interval: "hour" | "day" | "week"): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    if (interval === "hour") {
      const hour = String(date.getHours()).padStart(2, "0");
      return `${year}-${month}-${day}T${hour}:00:00Z`;
    } else if (interval === "day") {
      return `${year}-${month}-${day}`;
    } else {
      // Week - use ISO week
      const weekNumber = this.getISOWeek(date);
      return `${year}-W${String(weekNumber).padStart(2, "0")}`;
    }
  }

  /**
   * Get ISO week number
   */
  private getISOWeek(date: Date): number {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 4 - (d.getDay() || 7));
    const yearStart = new Date(d.getFullYear(), 0, 1);
    return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  }

  /**
   * Clear all metrics
   */
  clear(): void {
    this.predictionMetrics = [];
    this.alertMetrics = [];
    this.patientOutcomes = [];
    this.systemMetrics = [];
    this.cdsMetrics = [];
  }

  /**
   * Export metrics as JSON
   */
  exportMetrics(): string {
    return JSON.stringify(
      {
        predictions: this.predictionMetrics,
        alerts: this.alertMetrics,
        outcomes: this.patientOutcomes,
        system: this.systemMetrics,
        cds: this.cdsMetrics,
        exportedAt: new Date().toISOString(),
      },
      null,
      2
    );
  }
}

// Export singleton instance
export const analyticsService = new AnalyticsService();
