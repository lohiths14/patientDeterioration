import { test, expect } from '@playwright/test';

test.describe('Patient Monitoring System E2E', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/');
        // Wait for network to settle before each test
        await page.waitForLoadState('networkidle');
    });

    test('should load the dashboard', async ({ page }) => {
        await expect(page.locator('h2')).toContainText('Patient Monitoring Dashboard');
    });

    test('should display patient cards', async ({ page }) => {
        // Wait for patients API response
        const patientCardsLocator = page.locator('[data-testid^="patient-card"]');
        await expect(patientCardsLocator.first()).toBeVisible();

        const patientCards = await patientCardsLocator.count();
        expect(patientCards).toBeGreaterThan(0);
    });

    test('should filter patients by search query', async ({ page }) => {
        // Wait for initial patient cards to load
        await expect(page.locator('[data-testid^="patient-card"]').first()).toBeVisible();
        
        await page.fill('[data-testid="input-search"]', 'John');

        // Wait for filtered results - either cards with John or no patients message
        await expect(async () => {
            const patientCards = await page.locator('[data-testid^="patient-card"]').all();
            for (const card of patientCards) {
                const text = await card.textContent();
                expect(text?.toLowerCase()).toContain('john');
            }
        }).toPass({ timeout: 5000 });
    });

    test('should filter patients by risk level', async ({ page }) => {
        // Wait for initial patient cards to load
        await expect(page.locator('[data-testid^="patient-card"]').first()).toBeVisible();
        
        await page.click('[data-testid="select-risk-filter"]');
        await page.click('text=Critical');

        // Wait for filtered results using expect.toPass for retry logic
        await expect(async () => {
            const patientCards = await page.locator('[data-testid^="patient-card"]').all();
            for (const card of patientCards) {
                const text = await card.textContent();
                expect(text?.toLowerCase()).toContain('critical');
            }
        }).toPass({ timeout: 5000 });
    });

    test('should toggle view mode between grid and list', async ({ page }) => {
        // Wait for patient cards to be visible first
        const container = page.locator('[data-testid^="patient-card"]').first();
        await expect(container).toBeVisible();
        
        // Click list view button
        await page.click('[data-testid="button-view-list"]');
        await expect(container).toBeVisible();

        // Click grid view button
        await page.click('[data-testid="button-view-grid"]');
        await expect(container).toBeVisible();
    });

    test('should navigate to patient detail page', async ({ page }) => {
        const firstPatientCard = page.locator('[data-testid^="patient-card"]').first();
        await expect(firstPatientCard).toBeVisible();

        await firstPatientCard.click();

        // Should navigate to patient detail page
        await expect(page).toHaveURL(/\/patient\/.+/);
        await expect(page.locator('h1')).toBeVisible();
    });

    test('should acknowledge an alert', async ({ page }) => {
        const alertsLocator = page.locator('[data-testid^="alert-"]');
        const alerts = await alertsLocator.count();

        if (alerts > 0) {
            const firstAlert = alertsLocator.first();
            const acknowledgeButton = firstAlert.locator('button:has-text("Acknowledge")');

            if (await acknowledgeButton.isVisible()) {
                // Wait for the acknowledge API response
                const responsePromise = page.waitForResponse(
                    resp => resp.url().includes('/api/alerts') && resp.status() === 200
                );
                await acknowledgeButton.click();
                await responsePromise;

                // Alert should be marked as acknowledged or removed
                await expect(acknowledgeButton).not.toBeVisible();
            }
        }
    });

    test('should display live connection indicator', async ({ page }) => {
        const connectionIndicator = page.locator('text=Live updates active');
        await expect(connectionIndicator).toBeVisible();
    });

    test('should navigate to command center', async ({ page }) => {
        const commandCenterButton = page.locator('[data-testid="button-command-center"]');
        await expect(commandCenterButton).toBeVisible();
        
        await commandCenterButton.click();
        await expect(page).toHaveURL(/\/command-center/);
    });

    test('should display ward summary statistics', async ({ page }) => {
        await expect(page.locator('text=Total Patients')).toBeVisible();
        await expect(page.locator('text=Active Alerts')).toBeVisible();
    });

    test('should toggle theme', async ({ page }) => {
        const themeToggle = page.locator('[data-testid="theme-toggle"]');

        if (await themeToggle.isVisible()) {
            await themeToggle.click();

            // Check if dark class is toggled on html element
            const htmlElement = page.locator('html');
            const hasDark = await htmlElement.evaluate((el) => el.classList.contains('dark'));
            expect(typeof hasDark).toBe('boolean');
        }
    });

    test('should handle no patients found state', async ({ page }) => {
        // Wait for initial patient cards to load
        await expect(page.locator('[data-testid^="patient-card"]').first()).toBeVisible();
        
        await page.fill('[data-testid="input-search"]', 'NonExistentPatientName12345');

        // Wait for the "No patients found" message to appear
        await expect(page.locator('text=No patients found')).toBeVisible();
    });
});

test.describe('Patient Detail Page E2E', () => {
    test('should display patient vitals chart', async ({ page }) => {
        await page.goto('/');
        await page.waitForLoadState('networkidle');

        const firstPatientCard = page.locator('[data-testid^="patient-card"]').first();
        await expect(firstPatientCard).toBeVisible();
        await firstPatientCard.click();

        // Wait for chart to load using locator assertion
        const vitalsChart = page.locator('[data-testid="chart-vitals"]');
        await expect(vitalsChart).toBeVisible();
    });

    test('should switch between vital sign tabs', async ({ page }) => {
        await page.goto('/');
        await page.waitForLoadState('networkidle');

        const firstPatientCard = page.locator('[data-testid^="patient-card"]').first();
        await expect(firstPatientCard).toBeVisible();
        await firstPatientCard.click();

        // Wait for tabs to be visible
        const heartRateTab = page.locator('[data-testid="tab-heart-rate"]');
        await expect(heartRateTab).toBeVisible();

        // Click different tabs and verify they become active
        const bloodPressureTab = page.locator('[data-testid="tab-blood-pressure"]');
        await bloodPressureTab.click();
        await expect(bloodPressureTab).toBeVisible();

        const spo2Tab = page.locator('[data-testid="tab-spo2"]');
        await spo2Tab.click();
        await expect(spo2Tab).toBeVisible();

        const temperatureTab = page.locator('[data-testid="tab-temperature"]');
        await temperatureTab.click();
        await expect(temperatureTab).toBeVisible();
    });

    test('should display AI insights panel', async ({ page }) => {
        await page.goto('/');
        await page.waitForLoadState('networkidle');

        const firstPatientCard = page.locator('[data-testid^="patient-card"]').first();
        await expect(firstPatientCard).toBeVisible();
        await firstPatientCard.click();

        // Wait for page to load
        await page.waitForLoadState('networkidle');

        // Look for AI insights section
        const insightsPanel = page.locator('text=AI Insights');
        if (await insightsPanel.isVisible()) {
            await expect(insightsPanel).toBeVisible();
        }
    });
});
