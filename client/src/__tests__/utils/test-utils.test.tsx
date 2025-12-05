import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import {
  renderWithProviders,
  generateMockPatient,
  generateMockAlert,
  generateMockVitalSigns,
  generateMockPatients,
  generateMockAlerts,
  generateMockVitalsHistory,
  createTestQueryClient,
  setupUser,
} from './test-utils';

describe('Frontend Test Utils', () => {
  describe('renderWithProviders', () => {
    it('should render a component with all providers', () => {
      const TestComponent = () => <div>Test Content</div>;
      
      renderWithProviders(<TestComponent />);
      
      expect(screen.getByText('Test Content')).toBeInTheDocument();
    });

    it('should accept custom query client', () => {
      const customClient = createTestQueryClient();
      const TestComponent = () => <div>Custom Client Test</div>;
      
      renderWithProviders(<TestComponent />, { queryClient: customClient });
      
      expect(screen.getByText('Custom Client Test')).toBeInTheDocument();
    });
  });

  describe('generateMockPatient', () => {
    it('should generate a valid patient', () => {
      const patient = generateMockPatient();
      
      expect(patient).toBeDefined();
      expect(patient.id).toBeDefined();
      expect(patient.name).toBe('Test Patient');
      expect(patient.riskLevel).toBe('low');
    });

    it('should allow overriding properties', () => {
      const patient = generateMockPatient({
        name: 'John Doe',
        age: 50,
        riskLevel: 'high',
      });
      
      expect(patient.name).toBe('John Doe');
      expect(patient.age).toBe(50);
      expect(patient.riskLevel).toBe('high');
    });
  });

  describe('generateMockAlert', () => {
    it('should generate a valid alert', () => {
      const alert = generateMockAlert();
      
      expect(alert).toBeDefined();
      expect(alert.id).toBeDefined();
      expect(alert.status).toBe('active');
    });
  });

  describe('generateMockVitalSigns', () => {
    it('should generate vitals for different risk levels', () => {
      const lowRisk = generateMockVitalSigns({ riskLevel: 'low' });
      const critical = generateMockVitalSigns({ riskLevel: 'critical' });
      
      expect(lowRisk.oxygenSaturation).toBeGreaterThan(critical.oxygenSaturation);
      expect(critical.heartRate).toBeGreaterThan(lowRisk.heartRate);
    });
  });

  describe('generateMockPatients', () => {
    it('should generate multiple patients', () => {
      const patients = generateMockPatients(5);
      
      expect(patients).toHaveLength(5);
      expect(patients[0].id).toBe('patient-1');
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
    });
  });

  describe('generateMockVitalsHistory', () => {
    it('should generate vitals history with correct count', () => {
      const history = generateMockVitalsHistory(10);
      
      expect(history).toHaveLength(10);
    });

    it('should have timestamps in chronological order', () => {
      const history = generateMockVitalsHistory(5);
      
      for (let i = 1; i < history.length; i++) {
        const prev = new Date(history[i - 1].timestamp);
        const curr = new Date(history[i].timestamp);
        expect(curr.getTime()).toBeGreaterThan(prev.getTime());
      }
    });
  });

  describe('createTestQueryClient', () => {
    it('should create a query client with test defaults', () => {
      const client = createTestQueryClient();
      
      expect(client).toBeDefined();
      expect(client.getDefaultOptions().queries?.retry).toBe(false);
    });
  });

  describe('setupUser', () => {
    it('should return a user event instance', () => {
      const user = setupUser();
      
      expect(user).toBeDefined();
      expect(user.click).toBeDefined();
      expect(user.type).toBeDefined();
    });
  });
});
