import { type Page, type Locator, expect } from '@playwright/test';

/**
 * E2E Test Page Objects
 * Provides reusable page object models for E2E tests
 * Requirements: 1.1, 1.2, 1.3, 1.4
 */

/**
 * Login Page Object
 */
export class LoginPage {
  readonly page: Page;
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly submitButton: Locator;
  readonly errorMessage: Locator;
  readonly registerLink: Locator;

  constructor(page: Page) {
    this.page = page;
    this.usernameInput = page.locator('input#username, input[name="username"]');
    this.passwordInput = page.locator('input#password, input[name="password"]');
    this.submitButton = page.locator('button[type="submit"]');
    this.errorMessage = page.locator('[role="alert"], .error-message, text=/Login failed|Invalid/i');
    this.registerLink = page.locator('text=Register, a[href="/register"]');
  }

  async goto(): Promise<void> {
    await this.page.goto('/login');
    await this.page.waitForLoadState('networkidle');
  }

  async login(username: string, password: string): Promise<void> {
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  async expectErrorMessage(): Promise<void> {
    await expect(this.errorMessage).toBeVisible();
  }

  async expectSuccessfulLogin(): Promise<void> {
    await expect(this.page).toHaveURL(/\/(dashboard)?$/);
  }
}

/**
 * Dashboard Page Object
 */
export class DashboardPage {
  readonly page: Page;
  readonly header: Locator;
  readonly searchInput: Locator;
  readonly riskFilter: Locator;
  readonly patientCards: Locator;
  readonly wardSummary: Locator;
  readonly alertPanel: Locator;
  readonly commandCenterButton: Locator;
  readonly themeToggle: Locator;
  readonly viewGridButton: Locator;
  readonly viewListButton: Locator;
  readonly liveIndicator: Locator;

  constructor(page: Page) {
    this.page = page;
    this.header = page.locator('h2:has-text("Patient Monitoring Dashboard")');
    this.searchInput = page.locator('[data-testid="input-search"]');
    this.riskFilter = page.locator('[data-testid="select-risk-filter"]');
    this.patientCards = page.locator('[data-testid^="patient-card"]');
    this.wardSummary = page.locator('text=Total Patients');
    this.alertPanel = page.locator('[data-testid^="alert-"]');
    this.commandCenterButton = page.locator('[data-testid="button-command-center"]');
    this.themeToggle = page.locator('[data-testid="theme-toggle"]');
    this.viewGridButton = page.locator('[data-testid="button-view-grid"]');
    this.viewListButton = page.locator('[data-testid="button-view-list"]');
    this.liveIndicator = page.locator('text=Live updates active');
  }

  async goto(): Promise<void> {
    await this.page.goto('/');
    await this.page.waitForLoadState('networkidle');
  }

  async waitForPatients(): Promise<void> {
    await expect(this.patientCards.first()).toBeVisible();
  }

  async searchPatients(query: string): Promise<void> {
    await this.searchInput.fill(query);
  }

  async filterByRiskLevel(level: string): Promise<void> {
    await this.riskFilter.click();
    await this.page.click(`text=${level}`);
  }

  async getPatientCount(): Promise<number> {
    return this.patientCards.count();
  }

  async clickPatientCard(index: number = 0): Promise<void> {
    await this.patientCards.nth(index).click();
  }

  async toggleTheme(): Promise<void> {
    await this.themeToggle.click();
  }

  async switchToListView(): Promise<void> {
    await this.viewListButton.click();
  }

  async switchToGridView(): Promise<void> {
    await this.viewGridButton.click();
  }

  async goToCommandCenter(): Promise<void> {
    await this.commandCenterButton.click();
    await expect(this.page).toHaveURL(/\/command-center/);
  }
}

/**
 * Patient Detail Page Object
 */
export class PatientDetailPage {
  readonly page: Page;
  readonly patientName: Locator;
  readonly vitalsChart: Locator;
  readonly heartRateTab: Locator;
  readonly bloodPressureTab: Locator;
  readonly spo2Tab: Locator;
  readonly temperatureTab: Locator;
  readonly aiInsightsPanel: Locator;
  readonly medicationsList: Locator;
  readonly prescriptionsList: Locator;
  readonly backButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.patientName = page.locator('h1');
    this.vitalsChart = page.locator('[data-testid="chart-vitals"]');
    this.heartRateTab = page.locator('[data-testid="tab-heart-rate"]');
    this.bloodPressureTab = page.locator('[data-testid="tab-blood-pressure"]');
    this.spo2Tab = page.locator('[data-testid="tab-spo2"]');
    this.temperatureTab = page.locator('[data-testid="tab-temperature"]');
    this.aiInsightsPanel = page.locator('text=AI Insights');
    this.medicationsList = page.locator('[data-testid="medications-list"]');
    this.prescriptionsList = page.locator('[data-testid="prescriptions-list"]');
    this.backButton = page.locator('button:has-text("Back"), a[href="/"]');
  }

  async waitForLoad(): Promise<void> {
    await expect(this.patientName).toBeVisible();
    await this.page.waitForLoadState('networkidle');
  }

  async getPatientName(): Promise<string | null> {
    return this.patientName.textContent();
  }

  async selectVitalTab(tab: 'heartRate' | 'bloodPressure' | 'spo2' | 'temperature'): Promise<void> {
    const tabMap = {
      heartRate: this.heartRateTab,
      bloodPressure: this.bloodPressureTab,
      spo2: this.spo2Tab,
      temperature: this.temperatureTab,
    };
    await tabMap[tab].click();
  }

  async goBack(): Promise<void> {
    await this.backButton.click();
  }
}

/**
 * Command Center Page Object
 */
export class CommandCenterPage {
  readonly page: Page;
  readonly header: Locator;
  readonly patientCards: Locator;
  readonly alertPanel: Locator;
  readonly riskFilter: Locator;
  readonly sortSelect: Locator;
  readonly wardSummary: Locator;

  constructor(page: Page) {
    this.page = page;
    this.header = page.locator('h1:has-text("Command Center"), h2:has-text("Command Center")');
    this.patientCards = page.locator('[data-testid^="patient-card"]');
    this.alertPanel = page.locator('[data-testid="alert-panel"], [data-testid^="alert-"]');
    this.riskFilter = page.locator('[data-testid="risk-filter"], [data-testid="select-risk-filter"]');
    this.sortSelect = page.locator('[data-testid="sort-select"]');
    this.wardSummary = page.locator('[data-testid="ward-summary"]');
  }

  async goto(): Promise<void> {
    await this.page.goto('/command-center');
    await this.page.waitForLoadState('networkidle');
  }

  async waitForLoad(): Promise<void> {
    await this.page.waitForLoadState('networkidle');
  }

  async filterByRiskLevel(level: string): Promise<void> {
    await this.riskFilter.click();
    await this.page.click(`text=${level}`);
  }

  async sortBy(option: string): Promise<void> {
    await this.sortSelect.click();
    await this.page.click(`text=${option}`);
  }

  async getPatientCount(): Promise<number> {
    return this.patientCards.count();
  }

  async acknowledgeAlert(index: number = 0): Promise<void> {
    const alert = this.alertPanel.nth(index);
    const acknowledgeButton = alert.locator('button:has-text("Acknowledge")');
    if (await acknowledgeButton.isVisible()) {
      await acknowledgeButton.click();
    }
  }
}

/**
 * Settings Page Object
 */
export class SettingsPage {
  readonly page: Page;
  readonly header: Locator;
  readonly themeToggle: Locator;
  readonly notificationSettings: Locator;
  readonly saveButton: Locator;
  readonly successMessage: Locator;

  constructor(page: Page) {
    this.page = page;
    this.header = page.locator('h1:has-text("Settings"), h2:has-text("Settings")');
    this.themeToggle = page.locator('[data-testid="theme-toggle"]');
    this.notificationSettings = page.locator('[data-testid="notification-settings"]');
    this.saveButton = page.locator('button:has-text("Save")');
    this.successMessage = page.locator('text=/saved|success/i');
  }

  async goto(): Promise<void> {
    await this.page.goto('/settings');
    await this.page.waitForLoadState('networkidle');
  }

  async toggleTheme(): Promise<void> {
    await this.themeToggle.click();
  }

  async saveSettings(): Promise<void> {
    await this.saveButton.click();
  }

  async expectSaveSuccess(): Promise<void> {
    await expect(this.successMessage).toBeVisible();
  }
}

/**
 * Alert Panel Component Object
 */
export class AlertPanelComponent {
  readonly page: Page;
  readonly container: Locator;
  readonly alerts: Locator;
  readonly acknowledgeButtons: Locator;

  constructor(page: Page) {
    this.page = page;
    this.container = page.locator('[data-testid="alert-panel"]');
    this.alerts = page.locator('[data-testid^="alert-"]');
    this.acknowledgeButtons = page.locator('button:has-text("Acknowledge")');
  }

  async getAlertCount(): Promise<number> {
    return this.alerts.count();
  }

  async acknowledgeAlert(index: number = 0): Promise<void> {
    const alert = this.alerts.nth(index);
    const acknowledgeButton = alert.locator('button:has-text("Acknowledge")');
    
    if (await acknowledgeButton.isVisible()) {
      // Wait for API response
      const responsePromise = this.page.waitForResponse(
        (resp) => resp.url().includes('/api/alerts') && resp.status() === 200
      );
      await acknowledgeButton.click();
      await responsePromise;
    }
  }

  async getAlertText(index: number = 0): Promise<string | null> {
    return this.alerts.nth(index).textContent();
  }
}
