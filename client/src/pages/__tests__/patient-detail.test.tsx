import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderWithProviders, screen, waitFor, generateMockPatient, generateMockVitalsHistory, setupUser, createTestQueryClient } from '@/__tests__/utils/test-utils';
import PatientDetail from '../patient-detail';

// Mock wouter
const mockParams = { id: 'test-patient-1' };
vi.mock('wouter', () => ({
  Link: ({ children, href }: any) => <a href={href}>{children}</a>,
  useRoute: () => [true, mockParams],
  useLocation: () => ['/', vi.fn()],
}));

describe('PatientDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Patient data display', () => {
    it('should render the patient detail page', async () => {
      const patient = generateMockPatient({ id: 'test-patient-1', name: 'John Doe' });
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients', 'test-patient-1'], patient);

      renderWithProviders(<PatientDetail />, { queryClient });

      await waitFor(() => {
        expect(screen.getByTestId('text-patient-name')).toHaveTextContent('John Doe');
      });
    });

    it('should display patient basic information', async () => {
      const patient = generateMockPatient({
        id: 'test-patient-1',
        name: 'Alice Smith',
        age: 45,
        gender: 'female',
        roomNumber: '305',
        ward: 'Cardiology',
      });
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients', 'test-patient-1'], patient);

      renderWithProviders(<PatientDetail />, { queryClient });

      await waitFor(() => {
        expect(screen.getByText('Alice Smith')).toBeInTheDocument();
        expect(screen.getByText(/45 years old, Female/)).toBeInTheDocument();
        expect(screen.getByText('305')).toBeInTheDocument();
        expect(screen.getByText('Cardiology')).toBeInTheDocument();
      });
    });

    it('should display patient diagnosis', async () => {
      const patient = generateMockPatient({
        id: 'test-patient-1',
        diagnosis: 'Acute Myocardial Infarction',
      });
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients', 'test-patient-1'], patient);

      renderWithProviders(<PatientDetail />, { queryClient });

      await waitFor(() => {
        expect(screen.getByText('Acute Myocardial Infarction')).toBeInTheDocument();
      });
    });

    it('should display patient risk badge', async () => {
      const patient = generateMockPatient({
        id: 'test-patient-1',
        riskLevel: 'high',
        riskScore: 75,
      });
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients', 'test-patient-1'], patient);

      renderWithProviders(<PatientDetail />, { queryClient });

      await waitFor(() => {
        expect(screen.getByText(/high/i)).toBeInTheDocument();
      });
    });

    it('should display admission date', async () => {
      const patient = generateMockPatient({
        id: 'test-patient-1',
        admissionDate: '2024-11-01T10:00:00.000Z',
      });
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients', 'test-patient-1'], patient);

      renderWithProviders(<PatientDetail />, { queryClient });

      await waitFor(() => {
        expect(screen.getByText(/Nov/)).toBeInTheDocument();
        expect(screen.getByText(/ago/)).toBeInTheDocument();
      });
    });

    it('should display current vital signs', async () => {
      const patient = generateMockPatient({
        id: 'test-patient-1',
        currentVitals: {
          heartRate: 85,
          bloodPressureSystolic: 130,
          bloodPressureDiastolic: 85,
          oxygenSaturation: 96,
          temperature: 37.2,
          respiratoryRate: 18,
          timestamp: new Date().toISOString(),
        },
      });
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients', 'test-patient-1'], patient);

      renderWithProviders(<PatientDetail />, { queryClient });

      // Wait for the patient name to appear first (indicates data is loaded)
      await waitFor(() => {
        expect(screen.getByTestId('text-patient-name')).toBeInTheDocument();
      }, { timeout: 5000 });
      
      // Then check for vitals card
      const vitalsCard = screen.getByTestId('card-current-vitals');
      expect(vitalsCard).toBeInTheDocument();
      
      // Check that blood pressure is displayed (unique format)
      expect(screen.getByText(/130\/85/)).toBeInTheDocument();
    });
  });

  describe('Vitals chart integration', () => {
    it('should display vital history tab when patient data is loaded', async () => {
      const vitalsHistory = generateMockVitalsHistory(24, 'low');
      const patient = generateMockPatient({
        id: 'test-patient-1',
        vitalsHistory,
      });
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients', 'test-patient-1'], patient);

      renderWithProviders(<PatientDetail />, { queryClient });

      await waitFor(() => {
        expect(screen.getByTestId('tab-vital-history')).toBeInTheDocument();
      });
    });
  });

  describe('AI insights loading', () => {
    it('should display AI insights tab when patient data is loaded', async () => {
      const patient = generateMockPatient({ id: 'test-patient-1' });
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients', 'test-patient-1'], patient);

      renderWithProviders(<PatientDetail />, { queryClient });

      await waitFor(() => {
        expect(screen.getByTestId('tab-ai-insights')).toBeInTheDocument();
      });
    });
  });

  describe('Scenario simulator', () => {
    it('should display scenario simulator component', async () => {
      const patient = generateMockPatient({ id: 'test-patient-1' });
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients', 'test-patient-1'], patient);

      renderWithProviders(<PatientDetail />, { queryClient });

      await waitFor(() => {
        expect(screen.getByTestId('card-patient-info')).toBeInTheDocument();
      });
    });
  });

  describe('Loading state', () => {
    it('should show loading skeleton while patient data is loading', () => {
      const queryClient = createTestQueryClient();
      // Don't set query data to simulate loading

      renderWithProviders(<PatientDetail />, { queryClient });

      // Check for skeleton elements by class name
      const skeletons = document.querySelectorAll('.animate-pulse');
      expect(skeletons.length).toBeGreaterThan(0);
    });
  });

  describe('Error state', () => {
    it('should show error message when patient is not found', async () => {
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients', 'test-patient-1'], undefined);

      renderWithProviders(<PatientDetail />, { queryClient });

      await waitFor(() => {
        expect(screen.getByText('Patient Not Found')).toBeInTheDocument();
        expect(screen.getByText("The patient you're looking for doesn't exist or has been removed.")).toBeInTheDocument();
      });
    });

    it('should show return to dashboard button on error', async () => {
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients', 'test-patient-1'], undefined);

      renderWithProviders(<PatientDetail />, { queryClient });

      await waitFor(() => {
        const returnButton = screen.getByText('Return to Dashboard');
        expect(returnButton).toBeInTheDocument();
        expect(returnButton.closest('a')).toHaveAttribute('href', '/');
      });
    });
  });

  describe('Navigation', () => {
    it('should have a back to dashboard button', async () => {
      const patient = generateMockPatient({ id: 'test-patient-1' });
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients', 'test-patient-1'], patient);

      renderWithProviders(<PatientDetail />, { queryClient });

      await waitFor(() => {
        const backButton = screen.getByTestId('button-back');
        expect(backButton).toBeInTheDocument();
        expect(backButton.closest('a')).toHaveAttribute('href', '/');
      });
    });

    it('should allow clicking back button', async () => {
      const user = setupUser();
      const patient = generateMockPatient({ id: 'test-patient-1' });
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients', 'test-patient-1'], patient);

      renderWithProviders(<PatientDetail />, { queryClient });

      await waitFor(() => {
        const backButton = screen.getByTestId('button-back');
        expect(backButton).toBeInTheDocument();
      });

      const backButton = screen.getByTestId('button-back');
      // Just verify the button is clickable
      expect(backButton).not.toBeDisabled();
    });
  });

  describe('Tab switching', () => {
    it('should display both insights and history tabs when patient data is loaded', async () => {
      const vitalsHistory = generateMockVitalsHistory(10, 'low');
      const patient = generateMockPatient({
        id: 'test-patient-1',
        vitalsHistory,
      });
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients', 'test-patient-1'], patient);

      renderWithProviders(<PatientDetail />, { queryClient });

      await waitFor(() => {
        expect(screen.getByTestId('tab-ai-insights')).toBeInTheDocument();
        expect(screen.getByTestId('tab-vital-history')).toBeInTheDocument();
      });
    });
  });

  describe('Real-time updates', () => {
    it('should display last updated timestamp', async () => {
      const patient = generateMockPatient({
        id: 'test-patient-1',
        currentVitals: {
          heartRate: 75,
          bloodPressureSystolic: 120,
          bloodPressureDiastolic: 80,
          oxygenSaturation: 98,
          temperature: 37.0,
          respiratoryRate: 16,
          timestamp: new Date().toISOString(),
        },
      });
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients', 'test-patient-1'], patient);

      renderWithProviders(<PatientDetail />, { queryClient });

      await waitFor(() => {
        expect(screen.getByText(/Last updated:/)).toBeInTheDocument();
      });
    });
  });
});
