import { type Page } from '@playwright/test';

/**
 * E2E Test Fixtures
 * Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 2.4
 */

// User role types
export type UserRole = 'doctor' | 'nurse' | 'admin';

/**
 * Test user interface for authentication tests
 */
export interface TestUser {
  username: string;
  password: string;
  role: UserRole;
  name: string;
}

/**
 * Risk level types matching the application schema
 */
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

/**
 * Test patient interface for clinical data tests
 */
export interface TestPatient {
  id: string;
  name: string;
  age: number;
  gender: string;
  roomNumber: string;
  ward: string;
  riskLevel: RiskLevel;
  diagnosis: string;
}

/**
 * Test medication interface
 */
export interface TestMedication {
  id: string;
  patientId: string;
  name: string;
  dosage: string;
  frequency: string;
  startDate: string;
  endDate?: string;
  active: boolean;
}

/**
 * Test prescription interface
 */
export interface TestPrescription {
  id: string;
  patientId: string;
  doctorName: string;
  medicationDetails: string;
  instructions: string;
  date: string;
}

/**
 * Test alert interface
 */
export interface TestAlert {
  id: string;
  patientId: string;
  patientName: string;
  roomNumber: string;
  type: string;
  message: string;
  severity: 'warning' | 'critical';
  status: 'active' | 'acknowledged' | 'resolved';
}

// ============================================
// Test User Credentials Fixtures
// ============================================

/**
 * Default admin user for testing
 * Uses demo credentials from the login page
 */
export const adminUser: TestUser = {
  username: 'admin',
  password: 'admin123',
  role: 'admin',
  name: 'Admin User',
};

/**
 * Test doctor user
 */
export const doctorUser: TestUser = {
  username: 'doctor',
  password: 'doctor123',
  role: 'doctor',
  name: 'Dr. Test Doctor',
};

/**
 * Test nurse user
 */
export const nurseUser: TestUser = {
  username: 'nurse',
  password: 'nurse123',
  role: 'nurse',
  name: 'Test Nurse',
};

/**
 * Invalid user credentials for negative testing
 */
export const invalidUser: TestUser = {
  username: 'invaliduser',
  password: 'wrongpassword',
  role: 'nurse',
  name: 'Invalid User',
};

/**
 * Get test user by role
 */
export function getTestUserByRole(role: UserRole): TestUser {
  switch (role) {
    case 'admin':
      return adminUser;
    case 'doctor':
      return doctorUser;
    case 'nurse':
      return nurseUser;
    default:
      return adminUser;
  }
}

// ============================================
// Mock Patient Data Fixtures
// ============================================

/**
 * Sample test patients for E2E tests
 */
export const testPatients: TestPatient[] = [
  {
    id: 'test-patient-1',
    name: 'John Smith',
    age: 65,
    gender: 'Male',
    roomNumber: '101A',
    ward: 'ICU',
    riskLevel: 'high',
    diagnosis: 'Pneumonia',
  },
  {
    id: 'test-patient-2',
    name: 'Jane Doe',
    age: 45,
    gender: 'Female',
    roomNumber: '102B',
    ward: 'General',
    riskLevel: 'low',
    diagnosis: 'Post-operative recovery',
  },
  {
    id: 'test-patient-3',
    name: 'Robert Johnson',
    age: 72,
    gender: 'Male',
    roomNumber: '103C',
    ward: 'ICU',
    riskLevel: 'critical',
    diagnosis: 'Cardiac arrest recovery',
  },
  {
    id: 'test-patient-4',
    name: 'Emily Wilson',
    age: 38,
    gender: 'Female',
    roomNumber: '104D',
    ward: 'General',
    riskLevel: 'medium',
    diagnosis: 'Diabetes management',
  },
];

/**
 * Get test patient by risk level
 */
export function getTestPatientByRiskLevel(riskLevel: RiskLevel): TestPatient | undefined {
  return testPatients.find((p) => p.riskLevel === riskLevel);
}

/**
 * Get all test patients by risk level
 */
export function getTestPatientsByRiskLevel(riskLevel: RiskLevel): TestPatient[] {
  return testPatients.filter((p) => p.riskLevel === riskLevel);
}

// ============================================
// Mock Medication Data Fixtures
// ============================================

/**
 * Sample test medications
 */
export const testMedications: TestMedication[] = [
  {
    id: 'med-1',
    patientId: 'test-patient-1',
    name: 'Amoxicillin',
    dosage: '500mg',
    frequency: 'Every 8 hours',
    startDate: '2024-01-01',
    active: true,
  },
  {
    id: 'med-2',
    patientId: 'test-patient-1',
    name: 'Ibuprofen',
    dosage: '400mg',
    frequency: 'As needed',
    startDate: '2024-01-01',
    active: true,
  },
  {
    id: 'med-3',
    patientId: 'test-patient-3',
    name: 'Aspirin',
    dosage: '81mg',
    frequency: 'Once daily',
    startDate: '2024-01-01',
    active: true,
  },
];

// ============================================
// Mock Prescription Data Fixtures
// ============================================

/**
 * Sample test prescriptions
 */
export const testPrescriptions: TestPrescription[] = [
  {
    id: 'rx-1',
    patientId: 'test-patient-1',
    doctorName: 'Dr. Smith',
    medicationDetails: 'Amoxicillin 500mg',
    instructions: 'Take with food every 8 hours for 7 days',
    date: '2024-01-01',
  },
  {
    id: 'rx-2',
    patientId: 'test-patient-3',
    doctorName: 'Dr. Johnson',
    medicationDetails: 'Aspirin 81mg',
    instructions: 'Take once daily with breakfast',
    date: '2024-01-01',
  },
];

// ============================================
// Mock Alert Data Fixtures
// ============================================

/**
 * Sample test alerts
 */
export const testAlerts: TestAlert[] = [
  {
    id: 'alert-1',
    patientId: 'test-patient-3',
    patientName: 'Robert Johnson',
    roomNumber: '103C',
    type: 'vital_sign',
    message: 'Heart rate elevated above threshold',
    severity: 'critical',
    status: 'active',
  },
  {
    id: 'alert-2',
    patientId: 'test-patient-1',
    patientName: 'John Smith',
    roomNumber: '101A',
    type: 'vital_sign',
    message: 'Oxygen saturation below normal',
    severity: 'warning',
    status: 'active',
  },
];

// ============================================
// E2E Test Configuration
// ============================================

/**
 * E2E test configuration
 */
export interface E2ETestConfig {
  baseURL: string;
  testUsers: {
    doctor: TestUser;
    nurse: TestUser;
    admin: TestUser;
  };
  timeouts: {
    navigation: number;
    api: number;
    websocket: number;
  };
}

/**
 * Default E2E test configuration
 */
export const defaultTestConfig: E2ETestConfig = {
  baseURL: 'http://localhost:5000',
  testUsers: {
    doctor: doctorUser,
    nurse: nurseUser,
    admin: adminUser,
  },
  timeouts: {
    navigation: 30000,
    api: 10000,
    websocket: 15000,
  },
};
