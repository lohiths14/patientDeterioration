import { describe, it, expect, vi } from 'vitest';
import { renderWithProviders, screen, generateMockAlert, setupUser } from '@/__tests__/utils/test-utils';
import { AlertPanel } from '../alert-panel';
import type { Alert } from '@shared/schema';

// Mock wouter
vi.mock('wouter', () => ({
  Link: ({ children, href }: any) => <a href={href}>{children}</a>,
}));

describe('AlertPanel', () => {
  describe('Alert list rendering', () => {
    it('should render the alert panel', () => {
      const alerts = [generateMockAlert()];
      renderWithProviders(<AlertPanel alerts={alerts} />);

      expect(screen.getByTestId('panel-alerts')).toBeInTheDocument();
      expect(screen.getByText('Active Alerts')).toBeInTheDocument();
    });

    it('should display active alerts count', () => {
      const alerts = [
        generateMockAlert({ status: 'active' }),
        generateMockAlert({ status: 'active' }),
        generateMockAlert({ status: 'acknowledged' }),
      ];
      renderWithProviders(<AlertPanel alerts={alerts} />);

      expect(screen.getByText('2 requiring attention')).toBeInTheDocument();
    });

    it('should render multiple active alerts', () => {
      const alerts = [
        generateMockAlert({ id: 'alert-1', status: 'active', patientName: 'Patient One' }),
        generateMockAlert({ id: 'alert-2', status: 'active', patientName: 'Patient Two' }),
        generateMockAlert({ id: 'alert-3', status: 'active', patientName: 'Patient Three' }),
      ];
      renderWithProviders(<AlertPanel alerts={alerts} />);

      expect(screen.getByTestId('alert-item-alert-1')).toBeInTheDocument();
      expect(screen.getByTestId('alert-item-alert-2')).toBeInTheDocument();
      expect(screen.getByTestId('alert-item-alert-3')).toBeInTheDocument();
    });

    it('should show "All Clear" message when no alerts', () => {
      renderWithProviders(<AlertPanel alerts={[]} />);

      expect(screen.getByText('All Clear')).toBeInTheDocument();
      expect(screen.getByText('No active alerts at this time')).toBeInTheDocument();
    });

    it('should display alert details correctly', () => {
      const alert = generateMockAlert({
        patientName: 'John Doe',
        roomNumber: '305',
        message: 'Heart rate elevated',
        severity: 'critical',
        triggeredVitals: ['Heart Rate', 'Blood Pressure'],
      });
      renderWithProviders(<AlertPanel alerts={[alert]} />);

      expect(screen.getByText('John Doe')).toBeInTheDocument();
      expect(screen.getByText(/Room 305/)).toBeInTheDocument();
      expect(screen.getByText('Heart rate elevated')).toBeInTheDocument();
      expect(screen.getByText('Heart Rate')).toBeInTheDocument();
      expect(screen.getByText('Blood Pressure')).toBeInTheDocument();
    });

    it('should display critical severity alerts with appropriate styling', () => {
      const alert = generateMockAlert({ id: 'critical-alert', severity: 'critical', status: 'active' });
      renderWithProviders(<AlertPanel alerts={[alert]} />);

      const alertItem = screen.getByTestId('alert-item-critical-alert');
      expect(alertItem).toHaveClass('bg-destructive/10', 'border-destructive/30');
    });

    it('should display warning severity alerts with appropriate styling', () => {
      const alert = generateMockAlert({ id: 'warning-alert', severity: 'warning', status: 'active' });
      renderWithProviders(<AlertPanel alerts={[alert]} />);

      const alertItem = screen.getByTestId('alert-item-warning-alert');
      expect(alertItem).toHaveClass('bg-amber-500/10', 'border-amber-500/30');
    });

    it('should display acknowledged alerts with reduced opacity', () => {
      const activeAlert = generateMockAlert({ id: 'active-alert', status: 'active' });
      const acknowledgedAlert = generateMockAlert({ id: 'ack-alert', status: 'acknowledged' });
      renderWithProviders(<AlertPanel alerts={[activeAlert, acknowledgedAlert]} />);

      const alertItem = screen.getByTestId('alert-item-ack-alert');
      expect(alertItem).toHaveClass('opacity-60');
    });
  });

  describe('Acknowledge button functionality', () => {
    it('should render acknowledge button for active alerts', () => {
      const alert = generateMockAlert({ id: 'test-alert', status: 'active' });
      renderWithProviders(<AlertPanel alerts={[alert]} />);

      const acknowledgeButton = screen.getByTestId('button-acknowledge-test-alert');
      expect(acknowledgeButton).toBeInTheDocument();
      expect(acknowledgeButton).toHaveTextContent('Acknowledge');
    });

    it('should call onAcknowledge when acknowledge button is clicked', async () => {
      const user = setupUser();
      const onAcknowledge = vi.fn();
      const alert = generateMockAlert({ id: 'test-alert', status: 'active' });
      
      renderWithProviders(<AlertPanel alerts={[alert]} onAcknowledge={onAcknowledge} />);

      const acknowledgeButton = screen.getByTestId('button-acknowledge-test-alert');
      await user.click(acknowledgeButton);

      expect(onAcknowledge).toHaveBeenCalledWith('test-alert');
      expect(onAcknowledge).toHaveBeenCalledTimes(1);
    });

    it('should not render acknowledge button for acknowledged alerts', () => {
      const alert = generateMockAlert({ id: 'ack-alert', status: 'acknowledged' });
      renderWithProviders(<AlertPanel alerts={[alert]} />);

      const acknowledgeButton = screen.queryByTestId('button-acknowledge-ack-alert');
      expect(acknowledgeButton).not.toBeInTheDocument();
    });

    it('should handle multiple acknowledge clicks', async () => {
      const user = setupUser();
      const onAcknowledge = vi.fn();
      const alerts = [
        generateMockAlert({ id: 'alert-1', status: 'active' }),
        generateMockAlert({ id: 'alert-2', status: 'active' }),
      ];
      
      renderWithProviders(<AlertPanel alerts={alerts} onAcknowledge={onAcknowledge} />);

      await user.click(screen.getByTestId('button-acknowledge-alert-1'));
      await user.click(screen.getByTestId('button-acknowledge-alert-2'));

      expect(onAcknowledge).toHaveBeenCalledTimes(2);
      expect(onAcknowledge).toHaveBeenCalledWith('alert-1');
      expect(onAcknowledge).toHaveBeenCalledWith('alert-2');
    });
  });

  describe('Filtering and sorting', () => {
    it('should separate active and acknowledged alerts', () => {
      const alerts = [
        generateMockAlert({ id: 'active-1', status: 'active', patientName: 'Active Patient 1' }),
        generateMockAlert({ id: 'ack-1', status: 'acknowledged', patientName: 'Acknowledged Patient 1' }),
        generateMockAlert({ id: 'active-2', status: 'active', patientName: 'Active Patient 2' }),
      ];
      renderWithProviders(<AlertPanel alerts={alerts} />);

      // Active alerts should be displayed
      expect(screen.getByText('Active Patient 1')).toBeInTheDocument();
      expect(screen.getByText('Active Patient 2')).toBeInTheDocument();
      
      // Acknowledged section should appear
      expect(screen.getByText('Acknowledged')).toBeInTheDocument();
    });

    it('should display only active alerts when no acknowledged alerts exist', () => {
      const alerts = [
        generateMockAlert({ id: 'active-1', status: 'active' }),
        generateMockAlert({ id: 'active-2', status: 'active' }),
      ];
      renderWithProviders(<AlertPanel alerts={alerts} />);

      expect(screen.queryByText('Acknowledged')).not.toBeInTheDocument();
    });

    it('should limit acknowledged alerts display to 3', () => {
      const alerts = [
        generateMockAlert({ id: 'active-1', status: 'active' }),
        generateMockAlert({ id: 'ack-1', status: 'acknowledged', patientName: 'Ack 1' }),
        generateMockAlert({ id: 'ack-2', status: 'acknowledged', patientName: 'Ack 2' }),
        generateMockAlert({ id: 'ack-3', status: 'acknowledged', patientName: 'Ack 3' }),
        generateMockAlert({ id: 'ack-4', status: 'acknowledged', patientName: 'Ack 4' }),
      ];
      renderWithProviders(<AlertPanel alerts={alerts} />);

      expect(screen.getByText('Ack 1')).toBeInTheDocument();
      expect(screen.getByText('Ack 2')).toBeInTheDocument();
      expect(screen.getByText('Ack 3')).toBeInTheDocument();
      expect(screen.queryByText('Ack 4')).not.toBeInTheDocument();
    });
  });

  describe('Compact mode', () => {
    it('should render in compact mode', () => {
      const alerts = [generateMockAlert({ status: 'active' })];
      renderWithProviders(<AlertPanel alerts={alerts} compact />);

      // In compact mode, panel-alerts testid should not exist
      expect(screen.queryByTestId('panel-alerts')).not.toBeInTheDocument();
    });

    it('should show "No active alerts" message in compact mode when empty', () => {
      renderWithProviders(<AlertPanel alerts={[]} compact />);

      expect(screen.getByText('No active alerts')).toBeInTheDocument();
    });

    it('should limit alerts to 5 in compact mode', () => {
      const alerts = Array.from({ length: 10 }, (_, i) => 
        generateMockAlert({ id: `alert-${i}`, status: 'active', patientName: `Patient ${i}` })
      );
      renderWithProviders(<AlertPanel alerts={alerts} compact />);

      // Should show first 5 alerts
      expect(screen.getByText('Patient 0')).toBeInTheDocument();
      expect(screen.getByText('Patient 4')).toBeInTheDocument();
      
      // Should show "+5 more alerts" message
      expect(screen.getByText('+5 more alerts')).toBeInTheDocument();
    });

    it('should not show acknowledge button in compact mode', () => {
      const alert = generateMockAlert({ id: 'compact-alert', status: 'active' });
      renderWithProviders(<AlertPanel alerts={[alert]} compact />);

      const acknowledgeButton = screen.queryByTestId('button-acknowledge-compact-alert');
      expect(acknowledgeButton).not.toBeInTheDocument();
    });
  });

  describe('Time display', () => {
    it('should display relative time for alerts', () => {
      const recentTime = new Date(Date.now() - 5 * 60 * 1000).toISOString(); // 5 minutes ago
      const alert = generateMockAlert({ timestamp: recentTime });
      renderWithProviders(<AlertPanel alerts={[alert]} />);

      expect(screen.getByText(/ago/)).toBeInTheDocument();
    });
  });
});
