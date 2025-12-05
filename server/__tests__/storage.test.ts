import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { storage } from '../storage';
import type { VitalSigns } from '@shared/schema';

describe('Storage Layer', () => {
    describe('Patient Operations', () => {
        it('should retrieve all patients', async () => {
            const patients = await storage.getPatients();

            expect(patients).toBeInstanceOf(Array);
            expect(patients.length).toBeGreaterThan(0);
            expect(patients[0]).toHaveProperty('id');
            expect(patients[0]).toHaveProperty('name');
            expect(patients[0]).toHaveProperty('currentVitals');
        });

        it('should retrieve a single patient by ID', async () => {
            const patients = await storage.getPatients();
            const firstPatientId = patients[0].id;

            const patient = await storage.getPatient(firstPatientId);

            expect(patient).toBeDefined();
            expect(patient?.id).toBe(firstPatientId);
            expect(patient?.currentVitals).toBeDefined();
        });

        it('should return undefined for non-existent patient', async () => {
            const patient = await storage.getPatient('non-existent-id');

            expect(patient).toBeUndefined();
        });

        it('should update patient vitals correctly', async () => {
            const patients = await storage.getPatients();
            const testPatientId = patients[0].id;

            const newVitals: VitalSigns = {
                heartRate: 85,
                bloodPressureSystolic: 120,
                bloodPressureDiastolic: 80,
                oxygenSaturation: 97,
                temperature: 36.8,
                respiratoryRate: 16,
                timestamp: new Date().toISOString(),
            };

            const updatedPatient = await storage.updatePatientVitals(testPatientId, newVitals);

            expect(updatedPatient).toBeDefined();
            expect(updatedPatient?.currentVitals.heartRate).toBe(85);
            expect(updatedPatient?.currentVitals.oxygenSaturation).toBe(97);
        });
    });

    describe('Alert Operations', () => {
        it('should retrieve all alerts', async () => {
            const alerts = await storage.getAlerts();

            expect(alerts).toBeInstanceOf(Array);
            if (alerts.length > 0) {
                expect(alerts[0]).toHaveProperty('id');
                expect(alerts[0]).toHaveProperty('patientId');
                expect(alerts[0]).toHaveProperty('status');
            }
        });

        it('should acknowledge an alert', async () => {
            const alerts = await storage.getAlerts();
            const activeAlert = alerts.find(a => a.status === 'active');

            if (activeAlert) {
                const acknowledged = await storage.acknowledgeAlert(activeAlert.id);

                expect(acknowledged).toBeDefined();
                expect(acknowledged?.status).toBe('acknowledged');
            }
        });

        it('should return undefined for non-existent alert', async () => {
            const result = await storage.acknowledgeAlert('non-existent-alert-id');

            expect(result).toBeUndefined();
        });
    });

    describe('Ward Summary', () => {
        it('should generate ward summary with correct counts', async () => {
            const summary = await storage.getWardSummary();

            expect(summary).toHaveProperty('totalPatients');
            expect(summary).toHaveProperty('lowRisk');
            expect(summary).toHaveProperty('mediumRisk');
            expect(summary).toHaveProperty('highRisk');
            expect(summary).toHaveProperty('criticalRisk');
            expect(summary).toHaveProperty('activeAlerts');

            const total = summary.lowRisk + summary.mediumRisk + summary.highRisk + summary.criticalRisk;
            expect(total).toBe(summary.totalPatients);
        });

        it('should have non-negative counts', async () => {
            const summary = await storage.getWardSummary();

            expect(summary.totalPatients).toBeGreaterThanOrEqual(0);
            expect(summary.lowRisk).toBeGreaterThanOrEqual(0);
            expect(summary.mediumRisk).toBeGreaterThanOrEqual(0);
            expect(summary.highRisk).toBeGreaterThanOrEqual(0);
            expect(summary.criticalRisk).toBeGreaterThanOrEqual(0);
            expect(summary.activeAlerts).toBeGreaterThanOrEqual(0);
        });
    });
});
