import { describe, it, expect } from 'vitest';
import {
  createMockPatient,
  createMockAlert,
  createMockVitalSigns,
  generateMockPatients,
  generateMockAlerts,
  createMockWebSocket,
  assertValidPatient,
  assertValidAlert,
  assertValidVitalSigns,
} from './test-helpers';

describe('Backend Test Helpers', () => {
  describe('createMockPatient', () => {
    it('should create a valid patient with default values', () => {
      const patient = createMockPatient();
      
      expect(patient).toBeDefined();
      expect(patient.id).toBeDefined();
      expect(patient.name).toBe('Test Patient');
      expect(patient.age).toBe(65);
      expect(patient.riskLevel).toBe('low');
      expect(patient.currentVitals).toBeDefined();
    });

    it('should allow overriding patient properties', () => {
      const patient = createMockPatient({
        name: 'Custom Patient',
        age: 45,
        riskLevel: 'high',
      });
      
      expect(patient.name).toBe('Custom Patient');
      expect(patient.age).toBe(45);
      expect(patient.riskLevel).toBe('high');
    });

    it('should generate appropriate vitals for risk level', () => {
      const criticalPatient = createMockPatient({ riskLevel: 'critical' });
      expect(criticalPatient.riskScore).toBeGreaterThan(70);
      
      const lowRiskPatient = createMockPatient({ riskLevel: 'low' });
      expect(lowRiskPatient.riskScore).toBeLessThan(25);
    });
  });

  describe('createMockAlert', () => {
    it('should create a valid alert with default values', () => {
      const alert = createMockAlert();
      
      expect(alert).toBeDefined();
      expect(alert.id).toBeDefined();
      expect(alert.status).toBe('active');
      expect(alert.severity).toBe('warning');
    });

    it('should allow overriding alert properties', () => {
      const alert = createMockAlert({
        severity: 'critical',
        status: 'acknowledged',
      });
      
      expect(alert.severity).toBe('critical');
      expect(alert.status).toBe('acknowledged');
    });
  });

  describe('createMockVitalSigns', () => {
    it('should create normal vitals for low risk', () => {
      const vitals = createMockVitalSigns({ riskLevel: 'low' });
      
      expect(vitals.heartRate).toBeGreaterThanOrEqual(60);
      expect(vitals.heartRate).toBeLessThanOrEqual(100);
      expect(vitals.oxygenSaturation).toBeGreaterThanOrEqual(95);
    });

    it('should create abnormal vitals for critical risk', () => {
      const vitals = createMockVitalSigns({ riskLevel: 'critical' });
      
      // Critical patients have abnormal vitals (either too high or too low)
      expect(vitals.oxygenSaturation).toBeLessThan(90);
      expect(vitals.temperature).toBeGreaterThan(38.5);
    });
  });

  describe('generateMockPatients', () => {
    it('should generate multiple patients', () => {
      const patients = generateMockPatients(5);
      
      expect(patients).toHaveLength(5);
      expect(patients[0].id).toBe('patient-1');
      expect(patients[4].id).toBe('patient-5');
    });

    it('should respect risk distribution', () => {
      const patients = generateMockPatients(3, ['low', 'high', 'critical']);
      
      expect(patients[0].riskLevel).toBe('low');
      expect(patients[1].riskLevel).toBe('high');
      expect(patients[2].riskLevel).toBe('critical');
    });
  });

  describe('generateMockAlerts', () => {
    it('should generate multiple alerts', () => {
      const alerts = generateMockAlerts(3);
      
      expect(alerts).toHaveLength(3);
      expect(alerts[0].id).toBe('alert-1');
    });
  });

  describe('createMockWebSocket', () => {
    it('should create a mock WebSocket with required methods', () => {
      const ws = createMockWebSocket();
      
      expect(ws.send).toBeDefined();
      expect(ws.close).toBeDefined();
      expect(ws.on).toBeDefined();
      expect(ws.readyState).toBe(1); // OPEN
    });
  });

  describe('assertion helpers', () => {
    it('should validate a correct patient', () => {
      const patient = createMockPatient();
      expect(() => assertValidPatient(patient)).not.toThrow();
    });

    it('should throw for invalid patient', () => {
      expect(() => assertValidPatient(null)).toThrow();
      expect(() => assertValidPatient({ id: 123 })).toThrow();
    });

    it('should validate a correct alert', () => {
      const alert = createMockAlert();
      expect(() => assertValidAlert(alert)).not.toThrow();
    });

    it('should throw for invalid alert', () => {
      expect(() => assertValidAlert(null)).toThrow();
      expect(() => assertValidAlert({ status: 'invalid' })).toThrow();
    });

    it('should validate correct vital signs', () => {
      const vitals = createMockVitalSigns();
      expect(() => assertValidVitalSigns(vitals)).not.toThrow();
    });

    it('should throw for invalid vital signs', () => {
      expect(() => assertValidVitalSigns(null)).toThrow();
      expect(() => assertValidVitalSigns({ heartRate: -10 })).toThrow();
      expect(() => assertValidVitalSigns({ oxygenSaturation: 150 })).toThrow();
    });
  });
});
