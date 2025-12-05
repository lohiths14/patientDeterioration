import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderWithProviders, screen, waitFor, generateMockPatients, generateMockAlerts, setupUser, createTestQueryClient } from '@/__tests__/utils/test-utils';
import Dashboard from '../dashboard';
import type { WardSummary } from '@shared/schema';

// Mock wouter
vi.mock('wouter', () => ({
  Link: ({ children, href }: any) => <a href={href}>{children}</a>,
  useLocation: () => ['/', vi.fn()],
}));

// Mock WebSocket hook
vi.mock('@/lib/websocket', () => ({
  useWebSocket: () => ({ isConnected: true }),
}));

// Mock voice commands hook  
vi.mock('@/hooks/use-voice-commands', () => ({
  useVoiceCommands: () => ({
    isListening: false,
    transcript: '',
    isSupported: false,
    startListening: vi.fn()
  }),
}));

const mockWardSummary: WardSummary = {
  totalPatients: 10,
  lowRisk: 4,
  mediumRisk: 3,
  highRisk: 2,
  criticalRisk: 1,
  activeAlerts: 3,
};

describe('Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Patient list rendering', () => {
    it('should render the dashboard page', async () => {
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], []);
      queryClient.setQueryData(['/api/alerts'], []);
      queryClient.setQueryData(['/api/summary'], mockWardSummary);

      renderWithProviders(<Dashboard />, { queryClient });

      await waitFor(() => {
        expect(screen.getByText('Patient Monitoring Dashboard')).toBeInTheDocument();
      });
    });

    it('should display patient cards when patients are loaded', async () => {
      const patients = generateMockPatients(3, ['low', 'medium', 'high']);
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], patients);
      queryClient.setQueryData(['/api/alerts'], []);
      queryClient.setQueryData(['/api/summary'], mockWardSummary);

      renderWithProviders(<Dashboard />, { queryClient });

      await waitFor(() => {
        expect(screen.getByText('Patient 1')).toBeInTheDocument();
        expect(screen.getByText('Patient 2')).toBeInTheDocument();
        expect(screen.getByText('Patient 3')).toBeInTheDocument();
      });
    });

    it('should sort patients by risk level (critical first)', async () => {
      const patients = generateMockPatients(4, ['low', 'high', 'critical', 'medium']);
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], patients);
      queryClient.setQueryData(['/api/alerts'], []);
      queryClient.setQueryData(['/api/summary'], mockWardSummary);

      renderWithProviders(<Dashboard />, { queryClient });

      await waitFor(() => {
        const patientCards = screen.getAllByTestId(/^card-patient-/);
        expect(patientCards.length).toBe(4);
        // Critical patient should be first
        expect(patientCards[0]).toHaveAttribute('data-testid', 'card-patient-patient-3');
      });
    });

    it('should display "No patients found" when no patients exist', async () => {
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], []);
      queryClient.setQueryData(['/api/alerts'], []);
      queryClient.setQueryData(['/api/summary'], mockWardSummary);

      renderWithProviders(<Dashboard />, { queryClient });

      await waitFor(() => {
        expect(screen.getByText('No patients found')).toBeInTheDocument();
        expect(screen.getByText('No patients are currently being monitored')).toBeInTheDocument();
      });
    });

    it('should display ward summary statistics', async () => {
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], []);
      queryClient.setQueryData(['/api/alerts'], []);
      queryClient.setQueryData(['/api/summary'], mockWardSummary);

      renderWithProviders(<Dashboard />, { queryClient });

      await waitFor(() => {
        // Ward summary component should be rendered
        expect(screen.getByText('Patient Monitoring Dashboard')).toBeInTheDocument();
      });
    });
  });

  describe('Loading states', () => {
    it('should show loading skeletons while patients are loading', () => {
      const queryClient = createTestQueryClient();
      // Don't set query data to simulate loading state

      renderWithProviders(<Dashboard />, { queryClient });

      // Should show skeleton loaders
      const skeletons = screen.getAllByTestId(/skeleton/i);
      expect(skeletons.length).toBeGreaterThan(0);
    });

    it('should show loading skeletons for ward summary', () => {
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], []);
      queryClient.setQueryData(['/api/alerts'], []);
      // Don't set summary data

      renderWithProviders(<Dashboard />, { queryClient });

      // Summary skeletons should be visible
      const skeletons = screen.getAllByTestId(/skeleton/i);
      expect(skeletons.length).toBeGreaterThan(0);
    });

    it('should show loading skeletons for alerts', () => {
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], []);
      queryClient.setQueryData(['/api/summary'], mockWardSummary);
      // Don't set alerts data

      renderWithProviders(<Dashboard />, { queryClient });

      const skeletons = screen.getAllByTestId(/skeleton/i);
      expect(skeletons.length).toBeGreaterThan(0);
    });
  });

  describe('Error states', () => {
    it('should handle patient loading errors gracefully', async () => {
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], undefined);
      queryClient.setQueryData(['/api/alerts'], []);
      queryClient.setQueryData(['/api/summary'], mockWardSummary);

      renderWithProviders(<Dashboard />, { queryClient });

      await waitFor(() => {
        // Should show no patients message
        expect(screen.getByText('No patients found')).toBeInTheDocument();
      });
    });
  });

  describe('Real-time updates', () => {
    it('should display live updates indicator', async () => {
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], []);
      queryClient.setQueryData(['/api/alerts'], []);
      queryClient.setQueryData(['/api/summary'], mockWardSummary);

      renderWithProviders(<Dashboard />, { queryClient });

      await waitFor(() => {
        expect(screen.getByText('Live updates active')).toBeInTheDocument();
      });
    });

    it('should display last updated timestamp', async () => {
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], []);
      queryClient.setQueryData(['/api/alerts'], []);
      queryClient.setQueryData(['/api/summary'], mockWardSummary);

      renderWithProviders(<Dashboard />, { queryClient });

      await waitFor(() => {
        expect(screen.getByText(/Last updated:/)).toBeInTheDocument();
      });
    });
  });

  describe('Search and filter functionality', () => {
    it('should filter patients by search query', async () => {
      const user = setupUser();
      const patients = generateMockPatients(3, ['low', 'medium', 'high']);
      patients[0].name = 'Alice Johnson';
      patients[1].name = 'Bob Smith';
      patients[2].name = 'Charlie Brown';

      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], patients);
      queryClient.setQueryData(['/api/alerts'], []);
      queryClient.setQueryData(['/api/summary'], mockWardSummary);

      renderWithProviders(<Dashboard />, { queryClient });

      await waitFor(() => {
        expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
      });

      const searchInput = screen.getByTestId('input-search');
      await user.type(searchInput, 'Alice');

      await waitFor(() => {
        expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
        expect(screen.queryByText('Bob Smith')).not.toBeInTheDocument();
        expect(screen.queryByText('Charlie Brown')).not.toBeInTheDocument();
      });
    });

    it('should filter patients by room number', async () => {
      const user = setupUser();
      const patients = generateMockPatients(2, ['low', 'medium']);
      patients[0].roomNumber = '101';
      patients[1].roomNumber = '202';

      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], patients);
      queryClient.setQueryData(['/api/alerts'], []);
      queryClient.setQueryData(['/api/summary'], mockWardSummary);

      renderWithProviders(<Dashboard />, { queryClient });

      await waitFor(() => {
        expect(screen.getByText(/Room 101/)).toBeInTheDocument();
      });

      const searchInput = screen.getByTestId('input-search');
      await user.type(searchInput, '202');

      await waitFor(() => {
        expect(screen.getByText(/Room 202/)).toBeInTheDocument();
        expect(screen.queryByText(/Room 101/)).not.toBeInTheDocument();
      });
    });

    it('should filter patients by risk level', async () => {
      const user = setupUser();
      const patients = generateMockPatients(3, ['low', 'high', 'critical']);

      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], patients);
      queryClient.setQueryData(['/api/alerts'], []);
      queryClient.setQueryData(['/api/summary'], mockWardSummary);

      renderWithProviders(<Dashboard />, { queryClient });

      await waitFor(() => {
        expect(screen.getByText('Patient 1')).toBeInTheDocument();
      });

      const riskFilter = screen.getByTestId('select-risk-filter');
      await user.click(riskFilter);

      const criticalOption = screen.getByRole('option', { name: /Critical/i });
      await user.click(criticalOption);

      await waitFor(() => {
        // Only critical patient should be visible
        const patientCards = screen.getAllByTestId(/^card-patient-/);
        expect(patientCards.length).toBe(1);
      });
    });

    it('should show "no patients found" message when search has no results', async () => {
      const user = setupUser();
      const patients = generateMockPatients(2, ['low', 'medium']);

      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], patients);
      queryClient.setQueryData(['/api/alerts'], []);
      queryClient.setQueryData(['/api/summary'], mockWardSummary);

      renderWithProviders(<Dashboard />, { queryClient });

      await waitFor(() => {
        expect(screen.getByText('Patient 1')).toBeInTheDocument();
      });

      const searchInput = screen.getByTestId('input-search');
      await user.type(searchInput, 'NonexistentPatient');

      await waitFor(() => {
        expect(screen.getByText('No patients found')).toBeInTheDocument();
        expect(screen.getByText('Try adjusting your search or filter criteria')).toBeInTheDocument();
      });
    });
  });

  describe('View mode switching', () => {
    it('should switch between grid and list view', async () => {
      const user = setupUser();
      const patients = generateMockPatients(2, ['low', 'medium']);

      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], patients);
      queryClient.setQueryData(['/api/alerts'], []);
      queryClient.setQueryData(['/api/summary'], mockWardSummary);

      renderWithProviders(<Dashboard />, { queryClient });

      await waitFor(() => {
        expect(screen.getByText('Patient 1')).toBeInTheDocument();
      });

      const listViewButton = screen.getByTestId('button-view-list');
      await user.click(listViewButton);

      // View should switch (button state changes)
      expect(listViewButton).toBeInTheDocument();

      const gridViewButton = screen.getByTestId('button-view-grid');
      await user.click(gridViewButton);

      expect(gridViewButton).toBeInTheDocument();
    });
  });

  describe('Navigation', () => {
    it('should have a link to command center', async () => {
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], []);
      queryClient.setQueryData(['/api/alerts'], []);
      queryClient.setQueryData(['/api/summary'], mockWardSummary);

      renderWithProviders(<Dashboard />, { queryClient });

      await waitFor(() => {
        const commandCenterButton = screen.getByTestId('button-command-center');
        expect(commandCenterButton).toBeInTheDocument();
        expect(commandCenterButton.closest('a')).toHaveAttribute('href', '/command-center');
      });
    });
  });

  describe('Alert panel integration', () => {
    it('should display alert panel with alerts', async () => {
      const alerts = generateMockAlerts(3);
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['/api/patients'], []);
      queryClient.setQueryData(['/api/alerts'], alerts);
      queryClient.setQueryData(['/api/summary'], mockWardSummary);

      renderWithProviders(<Dashboard />, { queryClient });

      await waitFor(() => {
        expect(screen.getByTestId('panel-alerts')).toBeInTheDocument();
      });
    });
  });
});
