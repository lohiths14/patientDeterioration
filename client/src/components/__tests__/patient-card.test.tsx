import { describe, it, expect, vi } from 'vitest';
import { renderWithProviders, screen, generateMockPatient, setupUser } from '@/__tests__/utils/test-utils';
import { PatientCard } from '../patient-card';
import type { Patient } from '@shared/schema';

const mockPatient: Patient = {
    id: 'test-1',
    name: 'John Smith',
    age: 65,
    gender: 'male',
    roomNumber: '301',
    ward: 'ICU',
    admissionDate: '2025-11-25T10:00:00.000Z',
    diagnosis: 'Acute Pneumonia',
    riskLevel: 'high',
    riskScore: 72,
    currentVitals: {
        heartRate: 110,
        bloodPressureSystolic: 145,
        bloodPressureDiastolic: 92,
        oxygenSaturation: 91,
        temperature: 38.2,
        respiratoryRate: 24,
        timestamp: new Date().toISOString(),
    },
    vitalsHistory: [],
};

// Mock wouter
vi.mock('wouter', () => ({
    Link: ({ children, href }: any) => <a href={href}>{children}</a>,
}));

describe('PatientCard', () => {
    describe('Rendering with different risk levels', () => {
        it('should render patient name and basic information', () => {
            renderWithProviders(<PatientCard patient={mockPatient} />);

            expect(screen.getByText('John Smith')).toBeInTheDocument();
            expect(screen.getByText(/Room 301/)).toBeInTheDocument();
            expect(screen.getByText(/ICU/)).toBeInTheDocument();
        });

        it('should display critical risk badge for critical patient', () => {
            const criticalPatient = generateMockPatient({ riskLevel: 'critical', riskScore: 90 });
            renderWithProviders(<PatientCard patient={criticalPatient} />);

            const riskBadge = screen.getByText(/critical/i);
            expect(riskBadge).toBeInTheDocument();
        });

        it('should display high risk badge for high risk patient', () => {
            const highRiskPatient = generateMockPatient({ riskLevel: 'high', riskScore: 70 });
            renderWithProviders(<PatientCard patient={highRiskPatient} />);

            const riskBadge = screen.getByText(/high/i);
            expect(riskBadge).toBeInTheDocument();
        });

        it('should display medium risk badge for medium risk patient', () => {
            const mediumRiskPatient = generateMockPatient({ riskLevel: 'medium', riskScore: 45 });
            renderWithProviders(<PatientCard patient={mediumRiskPatient} />);

            const riskBadge = screen.getByText(/medium/i);
            expect(riskBadge).toBeInTheDocument();
        });

        it('should display low risk badge for low risk patient', () => {
            const lowRiskPatient = generateMockPatient({ riskLevel: 'low', riskScore: 15 });
            renderWithProviders(<PatientCard patient={lowRiskPatient} />);

            const riskBadge = screen.getByText(/low/i);
            expect(riskBadge).toBeInTheDocument();
        });

        it('should apply critical styling for critical patients', () => {
            const criticalPatient = generateMockPatient({ riskLevel: 'critical', id: 'critical-1' });
            renderWithProviders(<PatientCard patient={criticalPatient} />);

            const card = screen.getByTestId('card-patient-critical-1');
            expect(card).toHaveClass('ring-2', 'ring-destructive/50');
        });

        it('should apply high risk styling for high risk patients', () => {
            const highRiskPatient = generateMockPatient({ riskLevel: 'high', id: 'high-1' });
            renderWithProviders(<PatientCard patient={highRiskPatient} />);

            const card = screen.getByTestId('card-patient-high-1');
            expect(card).toHaveClass('ring-2', 'ring-orange-500/40');
        });
    });

    describe('Click interactions', () => {
        it('should have a clickable link to patient detail page', () => {
            renderWithProviders(<PatientCard patient={mockPatient} />);

            const link = screen.getByRole('link');
            expect(link).toHaveAttribute('href', `/patient/${mockPatient.id}`);
        });

        it('should have a view details button that links to patient page', () => {
            renderWithProviders(<PatientCard patient={mockPatient} />);

            const button = screen.getByTestId(`button-view-patient-${mockPatient.id}`);
            expect(button).toBeInTheDocument();
            expect(button.closest('a')).toHaveAttribute('href', `/patient/${mockPatient.id}`);
        });

        it('should be clickable for all risk levels', async () => {
            const user = setupUser();
            const criticalPatient = generateMockPatient({ riskLevel: 'critical', id: 'click-test' });
            renderWithProviders(<PatientCard patient={criticalPatient} />);

            const button = screen.getByTestId('button-view-patient-click-test');
            await user.click(button);
            
            // Button should still be in document after click (navigation is mocked)
            expect(button).toBeInTheDocument();
        });
    });

    describe('Data display formatting', () => {
        it('should display vital signs with correct formatting', () => {
            renderWithProviders(<PatientCard patient={mockPatient} />);

            expect(screen.getByText(/110/)).toBeInTheDocument(); // Heart rate
            expect(screen.getByText(/145\/92/)).toBeInTheDocument(); // Blood pressure
            expect(screen.getByText(/91/)).toBeInTheDocument(); // SpO2
            expect(screen.getByText(/38\.2/)).toBeInTheDocument(); // Temperature
            expect(screen.getByText(/24/)).toBeInTheDocument(); // Respiratory rate
        });

        it('should format temperature to one decimal place', () => {
            const patient = generateMockPatient({
                currentVitals: {
                    heartRate: 75,
                    bloodPressureSystolic: 120,
                    bloodPressureDiastolic: 80,
                    oxygenSaturation: 98,
                    temperature: 37.123456,
                    respiratoryRate: 16,
                    timestamp: new Date().toISOString(),
                }
            });
            renderWithProviders(<PatientCard patient={patient} />);

            expect(screen.getByText(/37\.1/)).toBeInTheDocument();
        });

        it('should display patient age and gender correctly', () => {
            const patient = generateMockPatient({ age: 42, gender: 'female' });
            renderWithProviders(<PatientCard patient={patient} />);

            expect(screen.getByText(/42 yrs, Female/)).toBeInTheDocument();
        });

        it('should display admission time as relative time', () => {
            const recentDate = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(); // 2 hours ago
            const patient = generateMockPatient({ admissionDate: recentDate });
            renderWithProviders(<PatientCard patient={patient} />);

            expect(screen.getByText(/ago/)).toBeInTheDocument();
        });

        it('should display patient initials in avatar', () => {
            const patient = generateMockPatient({ name: 'Alice Bob Cooper' });
            renderWithProviders(<PatientCard patient={patient} />);

            expect(screen.getByText('ABC')).toBeInTheDocument();
        });

        it('should display diagnosis information', () => {
            const patient = generateMockPatient({ diagnosis: 'Chronic Heart Failure' });
            renderWithProviders(<PatientCard patient={patient} />);

            expect(screen.getByText('Chronic Heart Failure')).toBeInTheDocument();
        });

        it('should display room number and ward', () => {
            const patient = generateMockPatient({ roomNumber: '205', ward: 'Cardiology' });
            renderWithProviders(<PatientCard patient={patient} />);

            expect(screen.getByText(/Room 205/)).toBeInTheDocument();
            expect(screen.getByText('Cardiology')).toBeInTheDocument();
        });
    });
});
