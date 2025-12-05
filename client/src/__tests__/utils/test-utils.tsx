import React, { ReactElement, createContext, useContext, ReactNode } from 'react';
import { render, RenderOptions, RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@/lib/theme-provider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { type Patient, type Alert, type VitalSigns, type RiskLevel, type User } from '@shared/schema';
import { vi } from 'vitest';

/**
 * Frontend Test Utilities
 * Provides custom render function with providers, mock data generators, and user event utilities
 */

// ============================================================================
// Mock Auth Context for Testing
// ============================================================================

interface MockUser {
  id: number;
  username: string;
  fullName: string;
  role: string;
}

interface AuthContextType {
  user: MockUser | null;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string, fullName: string, role: string) => Promise<void>;
  logout: () => Promise<void>;
  isLoading: boolean;
}

const MockAuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Mock AuthProvider for testing - provides a pre-authenticated user
 */
function MockAuthProvider({ children, user }: { children: ReactNode; user?: MockUser | null }) {
  const mockUser = user !== undefined ? user : {
    id: 1,
    username: 'testuser',
    fullName: 'Test User',
    role: 'nurse',
  };

  const value: AuthContextType = {
    user: mockUser,
    login: vi.fn().mockResolvedValue(undefined),
    register: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
    isLoading: false,
  };

  return (
    <MockAuthContext.Provider value={value}>
      {children}
    </MockAuthContext.Provider>
  );
}

// Override useAuth hook for tests
vi.mock('@/lib/auth', () => ({
  useAuth: () => {
    const context = useContext(MockAuthContext);
    if (context === undefined) {
      // Return a default mock if context is not available
      return {
        user: { id: 1, username: 'testuser', fullName: 'Test User', role: 'nurse' },
        login: vi.fn().mockResolvedValue(undefined),
        register: vi.fn().mockResolvedValue(undefined),
        logout: vi.fn().mockResolvedValue(undefined),
        isLoading: false,
      };
    }
    return context;
  },
  AuthProvider: ({ children }: { children: ReactNode }) => children,
}));

// ============================================================================
// Custom Render with Providers
// ============================================================================

interface CustomRenderOptions extends Omit<RenderOptions, 'wrapper'> {
  initialRoute?: string;
  queryClient?: QueryClient;
  user?: User;
  mockUser?: MockUser | null;
}

/**
 * Custom render function that wraps components with all necessary providers
 * This ensures components have access to React Query, Theme, Tooltip, and Auth contexts
 */
export function renderWithProviders(
  ui: ReactElement,
  options?: CustomRenderOptions
): RenderResult {
  const {
    initialRoute = '/',
    queryClient = createTestQueryClient(),
    mockUser,
    ...renderOptions
  } = options || {};

  // Set initial route if provided
  if (initialRoute !== '/') {
    window.history.pushState({}, 'Test page', initialRoute);
  }

  function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <MockAuthProvider user={mockUser}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <TooltipProvider>
              {children}
            </TooltipProvider>
          </QueryClientProvider>
        </ThemeProvider>
      </MockAuthProvider>
    );
  }

  return render(ui, { wrapper: Wrapper, ...renderOptions });
}

/**
 * Creates a test-specific QueryClient with appropriate defaults
 */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
        staleTime: 0,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

// ============================================================================

/**
 * Sets up user event for simulating user interactions
 * Returns a configured userEvent instance
 */
export function setupUser() {
  return userEvent.setup();
}

// ============================================================================
// Mock Data Generators for Frontend
// ============================================================================

/**
 * Generates a simple UUID for testing (not cryptographically secure)
 */
function generateTestId(): string {
  return `test-${Math.random().toString(36).substring(2, 15)}`;
}

/**
 * Generates a mock patient for frontend testing
 */
export function generateMockPatient(overrides?: Partial<Patient>): Patient {
  const id = overrides?.id || generateTestId();
  const riskLevel = overrides?.riskLevel || 'low';
  const vitals = overrides?.currentVitals || generateMockVitalSigns({ riskLevel: riskLevel as RiskLevel });

  return {
    id,
    name: 'Test Patient',
    age: 65,
    gender: 'male',
    roomNumber: '101',
    ward: 'General Ward A',
    admissionDate: new Date().toISOString(),
    diagnosis: 'Test Diagnosis',
    riskLevel,
    riskScore: riskLevel === 'critical' ? 85 : riskLevel === 'high' ? 60 : riskLevel === 'medium' ? 35 : 15,
    currentVitals: vitals,
    vitalsHistory: overrides?.vitalsHistory || [vitals],
    ...overrides,
  };
}

/**
 * Generates multiple mock patients with varied risk levels
 */
export function generateMockPatients(count: number, riskDistribution?: RiskLevel[]): Patient[] {
  const patients: Patient[] = [];

  for (let i = 0; i < count; i++) {
    const riskLevel = riskDistribution?.[i] || 'low';
    patients.push(generateMockPatient({
      id: `patient-${i + 1}`,
      name: `Patient ${i + 1}`,
      roomNumber: `${100 + i}`,
      riskLevel: riskLevel as RiskLevel,
    }));
  }

  return patients;
}

/**
 * Generates a mock alert for frontend testing
 */
export function generateMockAlert(overrides?: Partial<Alert>): Alert {
  return {
    id: generateTestId(),
    patientId: generateTestId(),
    patientName: 'Test Patient',
    roomNumber: '101',
    type: 'Risk Elevated',
    message: 'Test alert message',
    severity: 'warning',
    triggeredVitals: ['Heart Rate'],
    timestamp: new Date().toISOString(),
    status: 'active',
    ...overrides,
  };
}

/**
 * Generates multiple mock alerts
 */
export function generateMockAlerts(count: number): Alert[] {
  const alerts: Alert[] = [];

  for (let i = 0; i < count; i++) {
    alerts.push(generateMockAlert({
      id: `alert-${i + 1}`,
      patientId: `patient-${i + 1}`,
      patientName: `Patient ${i + 1}`,
    }));
  }

  return alerts;
}

/**
 * Generates mock vital signs appropriate for different risk levels
 */
export function generateMockVitalSigns(overrides?: Partial<VitalSigns> & { riskLevel?: RiskLevel }): VitalSigns {
  const riskLevel = overrides?.riskLevel || 'low';

  let baseVitals: VitalSigns;

  switch (riskLevel) {
    case 'critical':
      baseVitals = {
        heartRate: 130,
        bloodPressureSystolic: 80,
        bloodPressureDiastolic: 50,
        oxygenSaturation: 86,
        temperature: 39.0,
        respiratoryRate: 30,
        timestamp: new Date().toISOString(),
      };
      break;
    case 'high':
      baseVitals = {
        heartRate: 110,
        bloodPressureSystolic: 150,
        bloodPressureDiastolic: 95,
        oxygenSaturation: 92,
        temperature: 38.0,
        respiratoryRate: 24,
        timestamp: new Date().toISOString(),
      };
      break;
    case 'medium':
      baseVitals = {
        heartRate: 105,
        bloodPressureSystolic: 145,
        bloodPressureDiastolic: 92,
        oxygenSaturation: 94,
        temperature: 37.5,
        respiratoryRate: 22,
        timestamp: new Date().toISOString(),
      };
      break;
    default: // low
      baseVitals = {
        heartRate: 75,
        bloodPressureSystolic: 120,
        bloodPressureDiastolic: 80,
        oxygenSaturation: 98,
        temperature: 37.0,
        respiratoryRate: 16,
        timestamp: new Date().toISOString(),
      };
  }

  return {
    ...baseVitals,
    ...overrides,
    timestamp: overrides?.timestamp || baseVitals.timestamp,
  };
}

/**
 * Generates a vitals history array for testing charts
 */
export function generateMockVitalsHistory(count: number = 24, riskLevel: RiskLevel = 'low'): VitalSigns[] {
  const history: VitalSigns[] = [];
  const now = new Date();

  for (let i = count - 1; i >= 0; i--) {
    const timestamp = new Date(now.getTime() - i * 30 * 60 * 1000); // 30 minutes apart
    const vitals = generateMockVitalSigns({ riskLevel });
    vitals.timestamp = timestamp.toISOString();
    history.push(vitals);
  }

  return history;
}

/**
 * Generates a mock user for frontend testing
 */
export function generateMockUser(overrides?: Partial<User>): User {
  return {
    id: 1,
    username: 'testuser',
    password: 'hashedpassword',
    role: 'nurse',
    name: 'Test User',
    ...overrides,
  };
}

// ============================================================================
// Mock API Response Utilities
// ============================================================================

/**
 * Creates a mock fetch response for testing API calls
 */
export function createMockResponse<T>(data: T, status: number = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    json: async () => data,
    text: async () => JSON.stringify(data),
    headers: new Headers(),
    redirected: false,
    type: 'basic',
    url: '',
    clone: function () { return this; },
    body: null,
    bodyUsed: false,
    arrayBuffer: async () => new ArrayBuffer(0),
    blob: async () => new Blob(),
    formData: async () => new FormData(),
  } as Response;
}

/**
 * Mocks the global fetch function for testing
 */
export function mockFetch(response: any, status: number = 200): void {
  global.fetch = vi.fn().mockResolvedValue(createMockResponse(response, status));
}

/**
 * Mocks fetch to return an error
 */
export function mockFetchError(error: string = 'Network error'): void {
  global.fetch = vi.fn().mockRejectedValue(new Error(error));
}

// ============================================================================
// WebSocket Mock Utilities for Frontend
// ============================================================================

/**
 * Creates a mock WebSocket for frontend testing
 */
export function createMockWebSocket() {
  const listeners: Record<string, Function[]> = {};

  return {
    send: vi.fn(),
    close: vi.fn(),
    addEventListener: vi.fn((event: string, handler: Function) => {
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(handler);
    }),
    removeEventListener: vi.fn((event: string, handler: Function) => {
      if (listeners[event]) {
        listeners[event] = listeners[event].filter(h => h !== handler);
      }
    }),
    readyState: 1, // OPEN
    OPEN: 1,
    CLOSED: 3,
    CONNECTING: 0,
    CLOSING: 2,
    // Helper to trigger events in tests
    _trigger: (event: string, data?: any) => {
      if (listeners[event]) {
        listeners[event].forEach(handler => handler(data));
      }
    },
  };
}

// ============================================================================
// Test Helpers
// ============================================================================

/**
 * Waits for a specific amount of time (useful for testing animations or delays)
 */
export function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Helper to get common test IDs for querying elements
 */
export const testIds = {
  patientCard: (id: string) => `patient-card-${id}`,
  alertItem: (id: string) => `alert-item-${id}`,
  vitalSign: (type: string) => `vital-sign-${type}`,
  riskBadge: 'risk-badge',
  acknowledgeButton: 'acknowledge-button',
} as const;

// Re-export commonly used testing library utilities
export { screen, waitFor, within, fireEvent } from '@testing-library/react';
export { default as userEvent } from '@testing-library/user-event';
