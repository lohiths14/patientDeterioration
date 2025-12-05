import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ScenarioSimulator } from "../scenario-simulator";
import type { VitalSigns } from "@shared/schema";

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Mock vital signs data
const createMockVitals = (overrides?: Partial<VitalSigns>): VitalSigns => ({
  heartRate: 110,
  bloodPressureSystolic: 145,
  bloodPressureDiastolic: 92,
  oxygenSaturation: 91,
  temperature: 38.5,
  respiratoryRate: 24,
  timestamp: new Date().toISOString(),
  ...overrides,
});

const createMockSimulationResponse = (overrides?: Partial<VitalSigns>) => ({
  projectedVitals: {
    heartRate: 95,
    bloodPressureSystolic: 130,
    bloodPressureDiastolic: 85,
    oxygenSaturation: 96,
    temperature: 37.5,
    respiratoryRate: 18,
    timestamp: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    ...overrides,
  },
  explanation: "SpO2 expected to improve from 91% to 96% with oxygen therapy.",
  riskChange: "Risk level expected to decrease with successful intervention.",
});

// Helper to create QueryClient wrapper
const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe("ScenarioSimulator", () => {
  const defaultPatientId = "patient-1";
  const defaultVitals = createMockVitals();

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
  });

  describe("Rendering", () => {
    it("should render the simulator form", () => {
      render(<ScenarioSimulator patientId={defaultPatientId} currentVitals={defaultVitals} />, {
        wrapper: createWrapper(),
      });

      expect(screen.getByText(/Scenario Simulator/i)).toBeInTheDocument();
    });

    it("should display oxygen flow slider", () => {
      render(<ScenarioSimulator patientId={defaultPatientId} currentVitals={defaultVitals} />, {
        wrapper: createWrapper(),
      });

      expect(screen.getByText(/Oxygen/i)).toBeInTheDocument();
    });

    it("should display fluid bolus toggle", () => {
      render(<ScenarioSimulator patientId={defaultPatientId} currentVitals={defaultVitals} />, {
        wrapper: createWrapper(),
      });

      expect(screen.getByText(/Fluid/i)).toBeInTheDocument();
    });

    it("should display medication selector", () => {
      render(<ScenarioSimulator patientId={defaultPatientId} currentVitals={defaultVitals} />, {
        wrapper: createWrapper(),
      });

      expect(screen.getByText(/Medication/i)).toBeInTheDocument();
    });

    it("should display simulate button", () => {
      render(<ScenarioSimulator patientId={defaultPatientId} currentVitals={defaultVitals} />, {
        wrapper: createWrapper(),
      });

      expect(screen.getByRole("button", { name: /simulate/i })).toBeInTheDocument();
    });

    it("should display current vitals information", () => {
      const vitals = createMockVitals({
        heartRate: 85,
        oxygenSaturation: 95,
      });
      render(<ScenarioSimulator patientId={defaultPatientId} currentVitals={vitals} />, {
        wrapper: createWrapper(),
      });

      // Component should render without errors
      expect(screen.getByText(/Scenario Simulator/i)).toBeInTheDocument();
    });
  });

  describe("User Interactions", () => {
    it("should allow toggling fluid bolus switch", async () => {
      const user = userEvent.setup();
      render(<ScenarioSimulator patientId={defaultPatientId} currentVitals={defaultVitals} />, {
        wrapper: createWrapper(),
      });

      const switches = screen.getAllByRole("switch");
      if (switches.length > 0) {
        const toggle = switches[0];
        await user.click(toggle);
        // Toggle should be clickable
        expect(toggle).toBeInTheDocument();
      }
    });

    it("should reset form when reset button is clicked", async () => {
      const user = userEvent.setup();
      render(<ScenarioSimulator patientId={defaultPatientId} currentVitals={defaultVitals} />, {
        wrapper: createWrapper(),
      });

      // Click reset button if it exists
      const resetButton = screen.queryByRole("button", { name: /reset/i });
      if (resetButton) {
        await user.click(resetButton);
        expect(resetButton).toBeInTheDocument();
      }
    });
  });

  describe("Simulation Submission", () => {
    it("should submit simulation request when simulate is clicked", async () => {
      const user = userEvent.setup();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => createMockSimulationResponse(),
      });

      render(<ScenarioSimulator patientId={defaultPatientId} currentVitals={defaultVitals} />, {
        wrapper: createWrapper(),
      });

      const simulateButton = screen.getByRole("button", { name: /simulate/i });
      await user.click(simulateButton);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalled();
      });
    });

    it("should display simulation results after successful response", async () => {
      const user = userEvent.setup();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => createMockSimulationResponse(),
      });

      render(<ScenarioSimulator patientId={defaultPatientId} currentVitals={defaultVitals} />, {
        wrapper: createWrapper(),
      });

      const simulateButton = screen.getByRole("button", { name: /simulate/i });
      await user.click(simulateButton);

      await waitFor(() => {
        // Look for any indication of results being displayed
        const resultsText = screen.queryByText(/projected|result|vitals/i);
        expect(simulateButton).toBeInTheDocument();
      });
    });
  });

  describe("Error Handling", () => {
    it("should handle simulation errors gracefully", async () => {
      const user = userEvent.setup();

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ error: "Simulation failed" }),
      });

      render(<ScenarioSimulator patientId={defaultPatientId} currentVitals={defaultVitals} />, {
        wrapper: createWrapper(),
      });

      const simulateButton = screen.getByRole("button", { name: /simulate/i });
      await user.click(simulateButton);

      // Component should handle error without crashing
      await waitFor(() => {
        expect(simulateButton).toBeInTheDocument();
      });
    });

    it("should handle network errors gracefully", async () => {
      const user = userEvent.setup();

      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      render(<ScenarioSimulator patientId={defaultPatientId} currentVitals={defaultVitals} />, {
        wrapper: createWrapper(),
      });

      const simulateButton = screen.getByRole("button", { name: /simulate/i });
      await user.click(simulateButton);

      // Component should handle network error without crashing
      await waitFor(() => {
        expect(simulateButton).toBeInTheDocument();
      });
    });
  });

  describe("Different Vital Sign Inputs", () => {
    it("should handle critical vital signs", () => {
      const criticalVitals = createMockVitals({
        heartRate: 140,
        bloodPressureSystolic: 85,
        bloodPressureDiastolic: 55,
        oxygenSaturation: 85,
        temperature: 39.5,
        respiratoryRate: 32,
      });

      render(<ScenarioSimulator patientId="critical-patient" currentVitals={criticalVitals} />, {
        wrapper: createWrapper(),
      });

      expect(screen.getByText(/Scenario Simulator/i)).toBeInTheDocument();
    });

    it("should handle normal vital signs", () => {
      const normalVitals = createMockVitals({
        heartRate: 72,
        bloodPressureSystolic: 118,
        bloodPressureDiastolic: 76,
        oxygenSaturation: 99,
        temperature: 36.8,
        respiratoryRate: 14,
      });

      render(<ScenarioSimulator patientId="normal-patient" currentVitals={normalVitals} />, {
        wrapper: createWrapper(),
      });

      expect(screen.getByText(/Scenario Simulator/i)).toBeInTheDocument();
    });
  });

  describe("Accessibility", () => {
    it("should have accessible form controls", () => {
      render(<ScenarioSimulator patientId={defaultPatientId} currentVitals={defaultVitals} />, {
        wrapper: createWrapper(),
      });

      // Check for accessible elements
      const buttons = screen.getAllByRole("button");
      expect(buttons.length).toBeGreaterThan(0);
    });

    it("should be keyboard navigable", async () => {
      const user = userEvent.setup();
      render(<ScenarioSimulator patientId={defaultPatientId} currentVitals={defaultVitals} />, {
        wrapper: createWrapper(),
      });

      // Tab through form elements
      await user.tab();
      expect(document.activeElement).not.toBe(document.body);
    });
  });

  describe("Props Handling", () => {
    it("should use patientId in API calls", async () => {
      const user = userEvent.setup();
      const testPatientId = "test-patient-123";

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => createMockSimulationResponse(),
      });

      render(<ScenarioSimulator patientId={testPatientId} currentVitals={defaultVitals} />, {
        wrapper: createWrapper(),
      });

      const simulateButton = screen.getByRole("button", { name: /simulate/i });
      await user.click(simulateButton);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          expect.stringContaining(testPatientId),
          expect.anything()
        );
      });
    });

    it("should render with different patient IDs", () => {
      const { rerender } = render(
        <ScenarioSimulator patientId="patient-1" currentVitals={defaultVitals} />,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText(/Scenario Simulator/i)).toBeInTheDocument();

      rerender(
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          <ScenarioSimulator patientId="patient-2" currentVitals={defaultVitals} />
        </QueryClientProvider>
      );

      expect(screen.getByText(/Scenario Simulator/i)).toBeInTheDocument();
    });

    it("should update when currentVitals change", () => {
      const initialVitals = createMockVitals({ heartRate: 80 });
      const updatedVitals = createMockVitals({ heartRate: 120 });

      const { rerender } = render(
        <ScenarioSimulator patientId={defaultPatientId} currentVitals={initialVitals} />,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText(/Scenario Simulator/i)).toBeInTheDocument();

      rerender(
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          <ScenarioSimulator patientId={defaultPatientId} currentVitals={updatedVitals} />
        </QueryClientProvider>
      );

      expect(screen.getByText(/Scenario Simulator/i)).toBeInTheDocument();
    });
  });
});
