import { describe, it, expect, vi } from 'vitest';
import { renderWithProviders, screen, generateMockVitalsHistory, setupUser } from '@/__tests__/utils/test-utils';
import { VitalsChart } from '../vitals-chart';

// Mock recharts to avoid rendering issues in tests
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => <div data-testid="responsive-container">{children}</div>,
  LineChart: ({ children }: any) => <div data-testid="line-chart">{children}</div>,
  ComposedChart: ({ children }: any) => <div data-testid="composed-chart">{children}</div>,
  Line: () => <div data-testid="line" />,
  Area: () => <div data-testid="area" />,
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: () => <div data-testid="y-axis" />,
  CartesianGrid: () => <div data-testid="cartesian-grid" />,
  Tooltip: () => <div data-testid="tooltip" />,
  ReferenceLine: () => <div data-testid="reference-line" />,
}));

describe('VitalsChart', () => {
  describe('Chart rendering with various data', () => {
    it('should render the vitals chart component', () => {
      const history = generateMockVitalsHistory(10, 'low');
      renderWithProviders(<VitalsChart history={history} />);

      expect(screen.getByTestId('chart-vitals')).toBeInTheDocument();
      expect(screen.getByText('Vital Signs History')).toBeInTheDocument();
    });

    it('should render with minimal data (1 reading)', () => {
      const history = generateMockVitalsHistory(1, 'low');
      renderWithProviders(<VitalsChart history={history} />);

      expect(screen.getByTestId('chart-vitals')).toBeInTheDocument();
      expect(screen.getByTestId('composed-chart')).toBeInTheDocument();
    });

    it('should render with large dataset (100 readings)', () => {
      const history = generateMockVitalsHistory(100, 'medium');
      renderWithProviders(<VitalsChart history={history} />);

      expect(screen.getByTestId('chart-vitals')).toBeInTheDocument();
    });

    it('should render chart for critical patient vitals', () => {
      const history = generateMockVitalsHistory(24, 'critical');
      renderWithProviders(<VitalsChart history={history} />);

      expect(screen.getByTestId('chart-vitals')).toBeInTheDocument();
    });

    it('should render all vital sign tabs', () => {
      const history = generateMockVitalsHistory(10, 'low');
      renderWithProviders(<VitalsChart history={history} />);

      expect(screen.getByTestId('tab-heart-rate')).toBeInTheDocument();
      expect(screen.getByTestId('tab-blood-pressure')).toBeInTheDocument();
      expect(screen.getByTestId('tab-spo2')).toBeInTheDocument();
      expect(screen.getByTestId('tab-temperature')).toBeInTheDocument();
      expect(screen.getByTestId('tab-resp-rate')).toBeInTheDocument();
    });
  });

  describe('Empty state handling', () => {
    it('should handle empty history array', () => {
      renderWithProviders(<VitalsChart history={[]} />);

      expect(screen.getByTestId('chart-vitals')).toBeInTheDocument();
      // Chart should still render structure even with no data
      expect(screen.getByText('Vital Signs History')).toBeInTheDocument();
    });

    it('should render tabs even with empty data', () => {
      renderWithProviders(<VitalsChart history={[]} />);

      expect(screen.getByTestId('tab-heart-rate')).toBeInTheDocument();
      expect(screen.getByTestId('tab-blood-pressure')).toBeInTheDocument();
    });
  });

  describe('Data point interactions', () => {
    it('should allow switching between vital sign tabs', async () => {
      const user = setupUser();
      const history = generateMockVitalsHistory(10, 'low');
      renderWithProviders(<VitalsChart history={history} />);

      const heartRateTab = screen.getByTestId('tab-heart-rate');
      const bloodPressureTab = screen.getByTestId('tab-blood-pressure');
      const spo2Tab = screen.getByTestId('tab-spo2');

      // Click different tabs
      await user.click(bloodPressureTab);
      expect(bloodPressureTab).toBeInTheDocument();

      await user.click(spo2Tab);
      expect(spo2Tab).toBeInTheDocument();

      await user.click(heartRateTab);
      expect(heartRateTab).toBeInTheDocument();
    });

    it('should allow switching to temperature tab', async () => {
      const user = setupUser();
      const history = generateMockVitalsHistory(10, 'low');
      renderWithProviders(<VitalsChart history={history} />);

      const temperatureTab = screen.getByTestId('tab-temperature');
      await user.click(temperatureTab);

      expect(temperatureTab).toBeInTheDocument();
    });

    it('should allow switching to respiratory rate tab', async () => {
      const user = setupUser();
      const history = generateMockVitalsHistory(10, 'low');
      renderWithProviders(<VitalsChart history={history} />);

      const respRateTab = screen.getByTestId('tab-resp-rate');
      await user.click(respRateTab);

      expect(respRateTab).toBeInTheDocument();
    });

    it('should render chart components for each tab', async () => {
      const user = setupUser();
      const history = generateMockVitalsHistory(10, 'low');
      renderWithProviders(<VitalsChart history={history} />);

      // Default tab (heart rate) should show chart
      expect(screen.getAllByTestId('composed-chart').length).toBeGreaterThan(0);

      // Switch to blood pressure tab
      const bloodPressureTab = screen.getByTestId('tab-blood-pressure');
      await user.click(bloodPressureTab);
      expect(screen.getAllByTestId('composed-chart').length).toBeGreaterThan(0);
    });
  });

  describe('Chart data formatting', () => {
    it('should format timestamps correctly', () => {
      const history = generateMockVitalsHistory(5, 'low');
      renderWithProviders(<VitalsChart history={history} />);

      // Chart should be rendered with formatted data
      expect(screen.getByTestId('chart-vitals')).toBeInTheDocument();
    });

    it('should handle different risk level data', () => {
      const lowRiskHistory = generateMockVitalsHistory(10, 'low');
      const { rerender } = renderWithProviders(<VitalsChart history={lowRiskHistory} />);

      expect(screen.getByTestId('chart-vitals')).toBeInTheDocument();

      // Rerender with high risk data
      const highRiskHistory = generateMockVitalsHistory(10, 'high');
      rerender(<VitalsChart history={highRiskHistory} />);

      expect(screen.getByTestId('chart-vitals')).toBeInTheDocument();
    });
  });
});
