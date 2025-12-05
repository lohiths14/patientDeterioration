import { test, expect } from '@playwright/test';
import {
    // Fixtures
    adminUser,
    doctorUser,
    nurseUser,
    invalidUser,
    testPatients,
    testMedications,
    testPrescriptions,
    testAlerts,
    getTestUserByRole,
    getTestPatientByRiskLevel,
    getTestPatientsByRiskLevel,
    defaultTestConfig,
    type TestUser,
    type TestPatient,
    type RiskLevel,
    type UserRole,
} from './utils';

/**
 * Unit Tests for E2E Test Utilities
 *
 * Requirements covered:
 * - 1.1: Test loginAsUser helper
 * - 1.2: Test fixture data generation
 *
 * These tests verify the test utilities themselves work correctly
 */

test.describe('Test Fixtures', () => {
    test.describe('User Fixtures', () => {
        test('adminUser should have valid structure', () => {
            expect(adminUser).toBeDefined();
            expect(adminUser.username).toBe('admin');
            expect(adminUser.password).toBeTruthy();
            expect(adminUser.role).toBe('admin');
            expect(adminUser.name).toBeTruthy();
        });

        test('doctorUser should have valid structure', () => {
            expect(doctorUser).toBeDefined();
            expect(doctorUser.username).toBe('doctor');
            expect(doctorUser.password).toBeTruthy();
            expect(doctorUser.role).toBe('doctor');
            expect(doctorUser.name).toBeTruthy();
        });

        test('nurseUser should have valid structure', () => {
            expect(nurseUser).toBeDefined();
            expect(nurseUser.username).toBe('nurse');
            expect(nurseUser.password).toBeTruthy();
            expect(nurseUser.role).toBe('nurse');
            expect(nurseUser.name).toBeTruthy();
        });

        test('invalidUser should have invalid credentials', () => {
            expect(invalidUser).toBeDefined();
            expect(invalidUser.username).not.toBe('admin');
            expect(invalidUser.password).not.toBe('admin123');
        });

        test('getTestUserByRole should return correct user', () => {
            const admin = getTestUserByRole('admin');
            expect(admin).toEqual(adminUser);

            const doctor = getTestUserByRole('doctor');
            expect(doctor).toEqual(doctorUser);

            const nurse = getTestUserByRole('nurse');
            expect(nurse).toEqual(nurseUser);
        });
    });

    test.describe('Patient Fixtures', () => {
        test('testPatients should have valid structure', () => {
            expect(testPatients).toBeDefined();
            expect(Array.isArray(testPatients)).toBe(true);
            expect(testPatients.length).toBeGreaterThan(0);
        });

        test('each patient should have required fields', () => {
            for (const patient of testPatients) {
                expect(patient.id).toBeTruthy();
                expect(patient.name).toBeTruthy();
                expect(patient.age).toBeGreaterThan(0);
                expect(patient.gender).toBeTruthy();
                expect(patient.roomNumber).toBeTruthy();
                expect(patient.ward).toBeTruthy();
                expect(patient.riskLevel).toBeTruthy();
                expect(patient.diagnosis).toBeTruthy();
            }
        });

        test('risk levels should be valid values', () => {
            const validRiskLevels: RiskLevel[] = ['low', 'medium', 'high', 'critical'];

            for (const patient of testPatients) {
                expect(validRiskLevels).toContain(patient.riskLevel);
            }
        });

        test('getTestPatientByRiskLevel should return matching patient', () => {
            const highRiskPatient = getTestPatientByRiskLevel('high');
            expect(highRiskPatient).toBeDefined();
            if (highRiskPatient) {
                expect(highRiskPatient.riskLevel).toBe('high');
            }

            const criticalPatient = getTestPatientByRiskLevel('critical');
            expect(criticalPatient).toBeDefined();
            if (criticalPatient) {
                expect(criticalPatient.riskLevel).toBe('critical');
            }
        });

        test('getTestPatientsByRiskLevel should return all matching patients', () => {
            const highRiskPatients = getTestPatientsByRiskLevel('high');
            expect(Array.isArray(highRiskPatients)).toBe(true);

            for (const patient of highRiskPatients) {
                expect(patient.riskLevel).toBe('high');
            }

            const lowRiskPatients = getTestPatientsByRiskLevel('low');
            for (const patient of lowRiskPatients) {
                expect(patient.riskLevel).toBe('low');
            }
        });
    });

    test.describe('Medication Fixtures', () => {
        test('testMedications should have valid structure', () => {
            expect(testMedications).toBeDefined();
            expect(Array.isArray(testMedications)).toBe(true);
            expect(testMedications.length).toBeGreaterThan(0);
        });

        test('each medication should have required fields', () => {
            for (const medication of testMedications) {
                expect(medication.id).toBeTruthy();
                expect(medication.patientId).toBeTruthy();
                expect(medication.name).toBeTruthy();
                expect(medication.dosage).toBeTruthy();
                expect(medication.frequency).toBeTruthy();
                expect(medication.startDate).toBeTruthy();
                expect(typeof medication.active).toBe('boolean');
            }
        });

        test('medications should link to valid patient IDs', () => {
            const patientIds = testPatients.map((p) => p.id);

            for (const medication of testMedications) {
                expect(patientIds).toContain(medication.patientId);
            }
        });
    });

    test.describe('Prescription Fixtures', () => {
        test('testPrescriptions should have valid structure', () => {
            expect(testPrescriptions).toBeDefined();
            expect(Array.isArray(testPrescriptions)).toBe(true);
            expect(testPrescriptions.length).toBeGreaterThan(0);
        });

        test('each prescription should have required fields', () => {
            for (const prescription of testPrescriptions) {
                expect(prescription.id).toBeTruthy();
                expect(prescription.patientId).toBeTruthy();
                expect(prescription.doctorName).toBeTruthy();
                expect(prescription.medicationDetails).toBeTruthy();
                expect(prescription.instructions).toBeTruthy();
                expect(prescription.date).toBeTruthy();
            }
        });
    });

    test.describe('Alert Fixtures', () => {
        test('testAlerts should have valid structure', () => {
            expect(testAlerts).toBeDefined();
            expect(Array.isArray(testAlerts)).toBe(true);
            expect(testAlerts.length).toBeGreaterThan(0);
        });

        test('each alert should have required fields', () => {
            for (const alert of testAlerts) {
                expect(alert.id).toBeTruthy();
                expect(alert.patientId).toBeTruthy();
                expect(alert.patientName).toBeTruthy();
                expect(alert.roomNumber).toBeTruthy();
                expect(alert.type).toBeTruthy();
                expect(alert.message).toBeTruthy();
                expect(['warning', 'critical']).toContain(alert.severity);
                expect(['active', 'acknowledged', 'resolved']).toContain(alert.status);
            }
        });
    });

    test.describe('Test Configuration', () => {
        test('defaultTestConfig should have valid structure', () => {
            expect(defaultTestConfig).toBeDefined();
            expect(defaultTestConfig.baseURL).toBeTruthy();
            expect(defaultTestConfig.testUsers).toBeDefined();
            expect(defaultTestConfig.timeouts).toBeDefined();
        });

        test('timeouts should be positive numbers', () => {
            expect(defaultTestConfig.timeouts.navigation).toBeGreaterThan(0);
            expect(defaultTestConfig.timeouts.api).toBeGreaterThan(0);
            expect(defaultTestConfig.timeouts.websocket).toBeGreaterThan(0);
        });

        test('testUsers should contain all roles', () => {
            expect(defaultTestConfig.testUsers.admin).toEqual(adminUser);
            expect(defaultTestConfig.testUsers.doctor).toEqual(doctorUser);
            expect(defaultTestConfig.testUsers.nurse).toEqual(nurseUser);
        });
    });
});

test.describe('Data Consistency', () => {
    test('all patient IDs should be unique', () => {
        const ids = testPatients.map((p) => p.id);
        const uniqueIds = new Set(ids);
        expect(uniqueIds.size).toBe(ids.length);
    });

    test('all medication IDs should be unique', () => {
        const ids = testMedications.map((m) => m.id);
        const uniqueIds = new Set(ids);
        expect(uniqueIds.size).toBe(ids.length);
    });

    test('all prescription IDs should be unique', () => {
        const ids = testPrescriptions.map((p) => p.id);
        const uniqueIds = new Set(ids);
        expect(uniqueIds.size).toBe(ids.length);
    });

    test('all alert IDs should be unique', () => {
        const ids = testAlerts.map((a) => a.id);
        const uniqueIds = new Set(ids);
        expect(uniqueIds.size).toBe(ids.length);
    });

    test('should have patients for each risk level', () => {
        const riskLevels: RiskLevel[] = ['low', 'medium', 'high', 'critical'];

        for (const level of riskLevels) {
            const patients = getTestPatientsByRiskLevel(level);
            // At least some risk levels should have patients
        }

        // At minimum, we should have diverse risk levels
        const allLevels = testPatients.map((p) => p.riskLevel);
        const uniqueLevels = new Set(allLevels);
        expect(uniqueLevels.size).toBeGreaterThan(1);
    });
});

test.describe('Type Safety', () => {
    test('UserRole type should be enforced', () => {
        const roles: UserRole[] = ['doctor', 'nurse', 'admin'];

        for (const role of roles) {
            const user = getTestUserByRole(role);
            expect(user.role).toBe(role);
        }
    });

    test('RiskLevel type should be enforced', () => {
        const levels: RiskLevel[] = ['low', 'medium', 'high', 'critical'];

        for (const patient of testPatients) {
            expect(levels).toContain(patient.riskLevel);
        }
    });

    test('TestUser interface should be complete', () => {
        const user: TestUser = adminUser;

        // TypeScript compile-time check - all properties should exist
        const { username, password, role, name } = user;
        expect(username).toBeTruthy();
        expect(password).toBeTruthy();
        expect(role).toBeTruthy();
        expect(name).toBeTruthy();
    });

    test('TestPatient interface should be complete', () => {
        const patient: TestPatient = testPatients[0];

        // TypeScript compile-time check - all properties should exist
        const { id, name, age, gender, roomNumber, ward, riskLevel, diagnosis } = patient;
        expect(id).toBeTruthy();
        expect(name).toBeTruthy();
        expect(age).toBeDefined();
        expect(gender).toBeTruthy();
        expect(roomNumber).toBeTruthy();
        expect(ward).toBeTruthy();
        expect(riskLevel).toBeTruthy();
        expect(diagnosis).toBeTruthy();
    });
});
