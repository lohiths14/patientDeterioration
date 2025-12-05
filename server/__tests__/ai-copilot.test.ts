import { describe, it, expect, vi, beforeEach } from 'vitest';
import { generatePatientInsights, simulateScenario } from '../ai-copilot';
import type { Patient, VitalSigns } from '@shared/schema';
import OpenAI from 'openai';

// Mock OpenAI
vi.mock('openai');

const mockPatient: Patient = {
    id: 'test-patient-1',
    name: 'John Doe',
    age: 65,
    gender: 'male',
    roomNumber: '301',
    ward: 'ICU',
    admissionDate: '2025-11-25T10:00:00.000Z',
    diagnosis: 'Acute Pneumonia',
    riskLevel: 'high',
    riskScore: 72,
    currentVitals: {
        heartRate: 110,
        bloodPressureSystolic: 145,
        bloodPressureDiastolic: 92,
        oxygenSaturation: 91,
        temperature: 38.2,
        respiratoryRate: 24,
        timestamp: new Date().toISOString(),
    },
    vitalsHistory: [],
};

describe('AI Copilot Service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('generatePatientInsights', () => {
        it('should generate AI insights with OpenAI API', async () => {
            const mockCreate = vi.fn().mockResolvedValue({
                choices: [{
                    message: {
                        content: JSON.stringify({
                            summary: 'Patient shows elevated vital signs consistent with sepsis.',
                            riskExplanation: 'Multiple abnormal vitals indicate potential deterioration.',
                            predictedTimeline: 'Reassess within 2-4 hours',
                            recommendations: [
                                'Increase monitoring frequency',
                                'Review antibiotic coverage',
                                'Consider ICU consultation',
                            ],
                            confidence: 0.85,
                            criticalFindings: ['Low oxygen saturation'],
                        }),
                    },
                }],
            });

            (OpenAI as any).mockImplementation(() => ({
                chat: {
                    completions: {
                        create: mockCreate,
                    },
                },
            }));

            const insights = await generatePatientInsights(mockPatient);

            expect(insights).toBeDefined();
            expect(insights.summary).toContain('sepsis');
            expect(insights.recommendations).toBeInstanceOf(Array);
            expect(insights.recommendations.length).toBeGreaterThan(0);
            expect(insights.confidence).toBeGreaterThan(0);
            expect(insights.confidence).toBeLessThanOrEqual(1);
            expect(mockCreate).toHaveBeenCalledWith(
                expect.objectContaining({
                    model: 'gpt-4o',
                    response_format: { type: 'json_object' },
                })
            );
        });

        it('should use fallback insights when OpenAI API fails', async () => {
            const mockCreate = vi.fn().mockRejectedValue(new Error('API Error'));

            (OpenAI as any).mockImplementation(() => ({
                chat: {
                    completions: {
                        create: mockCreate,
                    },
                },
            }));

            const insights = await generatePatientInsights(mockPatient);

            expect(insights).toBeDefined();
            expect(insights.summary).toContain(mockPatient.name);
            expect(insights.summary).toContain(mockPatient.riskLevel.toUpperCase());
            expect(insights.recommendations).toBeInstanceOf(Array);
            expect(insights.recommendations.length).toBeGreaterThan(0);
            expect(insights.confidence).toBe(0.7); // Fallback confidence
        });

        it('should include trend analysis in insights', async () => {
            const patientWithHistory = {
                ...mockPatient,
                vitalsHistory: [
                    { ...mockPatient.currentVitals, timestamp: new Date(Date.now() - 3600000).toISOString() },
                    { ...mockPatient.currentVitals, oxygenSaturation: 89, timestamp: new Date(Date.now() - 1800000).toISOString() },
                    mockPatient.currentVitals,
                ],
            };

            const mockCreate = vi.fn().mockRejectedValue(new Error('Force fallback'));

            (OpenAI as any).mockImplementation(() => ({
                chat: {
                    completions: {
                        create: mockCreate,
                    },
                },
            }));

            const insights = await generatePatientInsights(patientWithHistory);

            expect(insights.trendAnalysis).toBeDefined();
            expect(typeof insights.trendAnalysis).toBe('string');
        });

        it('should generate recommendations based on risk level', async () => {
            const criticalPatient = { ...mockPatient, riskLevel: 'critical' as const };
            const lowRiskPatient = { ...mockPatient, riskLevel: 'low' as const };

            const mockCreate = vi.fn().mockRejectedValue(new Error('Use fallback'));

            (OpenAI as any).mockImplementation(() => ({
                chat: {
                    completions: {
                        create: mockCreate,
                    },
                },
            }));

            const criticalInsights = await generatePatientInsights(criticalPatient);
            const lowRiskInsights = await generatePatientInsights(lowRiskPatient);

            expect(criticalInsights.recommendations).toContain('Notify attending physician immediately');
            expect(lowRiskInsights.recommendations).toContain('Maintain current care plan');
        });
    });

    describe('simulateScenario', () => {
        it('should simulate treatment scenario with OpenAI', async () => {
            const mockCreate = vi.fn().mockResolvedValue({
                choices: [{
                    message: {
                        content: JSON.stringify({
                            projectedVitals: {
                                heartRate: 95,
                                bloodPressureSystolic: 135,
                                bloodPressureDiastolic: 85,
                                oxygenSaturation: 96,
                                temperature: 37.5,
                                respiratoryRate: 18,
                                timestamp: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
                            },
                            explanation: 'SpO2 expected to improve from 91% to 96%',
                            riskChange: 'Risk level may decrease with successful intervention',
                        }),
                    },
                }],
            });

            (OpenAI as any).mockImplementation(() => ({
                chat: {
                    completions: {
                        create: mockCreate,
                    },
                },
            }));

            const result = await simulateScenario(mockPatient, {
                oxygenFlow: 6,
                fluidBolus: true,
                medication: 'antipyretic',
            });

            expect(result).toBeDefined();
            expect(result.projectedVitals).toBeDefined();
            expect(result.projectedVitals.oxygenSaturation).toBeGreaterThan(mockPatient.currentVitals.oxygenSaturation);
            expect(result.explanation).toBeTruthy();
            expect(result.riskChange).toBeTruthy();
        });

        it('should use fallback simulation when API fails', async () => {
            const mockCreate = vi.fn().mockRejectedValue(new Error('API Error'));

            (OpenAI as any).mockImplementation(() => ({
                chat: {
                    completions: {
                        create: mockCreate,
                    },
                },
            }));

            const result = await simulateScenario(mockPatient, {
                oxygenFlow: 6,
            });

            expect(result).toBeDefined();
            expect(result.projectedVitals.oxygenSaturation).toBeGreaterThan(mockPatient.currentVitals.oxygenSaturation);
            expect(result.explanation).toContain('Fallback mode');
        });

        it('should model oxygen therapy effects in fallback', async () => {
            const mockCreate = vi.fn().mockRejectedValue(new Error('Use fallback'));

            (OpenAI as any).mockImplementation(() => ({
                chat: {
                    completions: {
                        create: mockCreate,
                    },
                },
            }));

            const result = await simulateScenario(mockPatient, {
                oxygenFlow: 6,
            });

            expect(result.projectedVitals.oxygenSaturation).toBeGreaterThan(mockPatient.currentVitals.oxygenSaturation);
            expect(result.projectedVitals.respiratoryRate).toBeLessThanOrEqual(mockPatient.currentVitals.respiratoryRate);
        });

        it('should model fluid bolus effects in fallback', async () => {
            const mockCreate = vi.fn().mockRejectedValue(new Error('Use fallback'));

            (OpenAI as any).mockImplementation(() => ({
                chat: {
                    completions: {
                        create: mockCreate,
                    },
                },
            }));

            const result = await simulateScenario(mockPatient, {
                fluidBolus: true,
            });

            expect(result.projectedVitals.bloodPressureSystolic).toBeGreaterThanOrEqual(mockPatient.currentVitals.bloodPressureSystolic);
        });

        it('should model antipyretic medication effects in fallback', async () => {
            const mockCreate = vi.fn().mockRejectedValue(new Error('Use fallback'));

            (OpenAI as any).mockImplementation(() => ({
                chat: {
                    completions: {
                        create: mockCreate,
                    },
                },
            }));

            const result = await simulateScenario(mockPatient, {
                medication: 'antipyretic',
            });

            expect(result.projectedVitals.temperature).toBeLessThan(mockPatient.currentVitals.temperature);
        });
    });
});
