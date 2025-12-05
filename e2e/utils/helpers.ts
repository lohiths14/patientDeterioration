import { type Page, expect } from '@playwright/test';
import { type TestUser, adminUser } from './fixtures';

/**
 * E2E Test Helper Functions
 * Requirements: 1.1, 1.2, 1.3, 1.4
 */

/**
 * Login as a specific user
 * Handles the complete authentication flow including navigation and verification
 * 
 * @param page - Playwright page object
 * @param user - Test user credentials (defaults to admin user)
 */
export async function loginAsUser(page: Page, user: TestUser = adminUser): Promise<void> {
  // Navigate to the app root
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  // Check if already logged in by looking for dashboard content
  const dashboardHeader = page.locator('h2:has-text("Patient Monitoring Dashboard")');
  const isDashboard = await dashboardHeader.isVisible().catch(() => false);

  if (isDashboard) {
    // Already logged in, no action needed
    return;
  }

  // Check if we're on the login page
  const loginForm = page.locator('form');
  const usernameInput = page.locator('input#username, input[name="username"]');
  const passwordInput = page.locator('input#password, input[name="password"]');
  const loginButton = page.locator('button[type="submit"]:has-text("Sign In"), button:has-text("Login")');

  // Wait for login form to be visible
  const hasLoginForm = await usernameInput.isVisible().catch(() => false);

  if (hasLoginForm) {
    // Fill in credentials
    await usernameInput.fill(user.username);
    await passwordInput.fill(user.password);

    // Submit the form
    await loginButton.click();

    // Wait for navigation to complete
    await page.waitForLoadState('networkidle');
  }
}

/**
 * Login and verify successful authentication
 * Throws an error if login fails
 * 
 * @param page - Playwright page object
 * @param user - Test user credentials
 */
export async function loginAndVerify(page: Page, user: TestUser = adminUser): Promise<void> {
  await loginAsUser(page, user);

  // Verify we're on the dashboard
  const dashboardHeader = page.locator('h2:has-text("Patient Monitoring Dashboard")');
  await expect(dashboardHeader).toBeVisible({ timeout: 10000 });
}

/**
 * Logout the current user
 * 
 * @param page - Playwright page object
 */
export async function logout(page: Page): Promise<void> {
  // Look for logout button or user menu
  const logoutButton = page.locator('button:has-text("Logout"), button:has-text("Sign Out")');
  const userMenu = page.locator('[data-testid="user-menu"], button:has-text("Account")');

  // Try direct logout button first
  if (await logoutButton.isVisible().catch(() => false)) {
    await logoutButton.click();
  } else if (await userMenu.isVisible().catch(() => false)) {
    // Open user menu and click logout
    await userMenu.click();
    await page.locator('text=Logout, text=Sign Out').first().click();
  }

  // Wait for redirect to login page
  await page.waitForLoadState('networkidle');
}

/**
 * Wait for WebSocket connection to be established
 * 
 * @param page - Playwright page object
 * @param timeout - Maximum time to wait in milliseconds
 */
export async function waitForWebSocketConnection(page: Page, timeout: number = 15000): Promise<void> {
  // Look for live connection indicator
  const liveIndicator = page.locator('text=/Live updates active|Connected|Real-time/i');
  
  await expect(liveIndicator).toBeVisible({ timeout });
}

/**
 * Mock an API error response using route interception
 * 
 * @param page - Playwright page object
 * @param endpoint - API endpoint pattern to intercept (e.g., '/api/patients')
 * @param statusCode - HTTP status code to return
 * @param errorMessage - Error message to include in response
 */
export async function mockApiError(
  page: Page,
  endpoint: string,
  statusCode: number,
  errorMessage: string = 'Mocked error'
): Promise<void> {
  await page.route(`**${endpoint}**`, (route) => {
    route.fulfill({
      status: statusCode,
      contentType: 'application/json',
      body: JSON.stringify({ error: errorMessage }),
    });
  });
}

/**
 * Clear all route mocks
 * 
 * @param page - Playwright page object
 */
export async function clearRouteMocks(page: Page): Promise<void> {
  await page.unrouteAll();
}

/**
 * Wait for API response
 * 
 * @param page - Playwright page object
 * @param urlPattern - URL pattern to match
 * @param timeout - Maximum time to wait
 */
export async function waitForApiResponse(
  page: Page,
  urlPattern: string | RegExp,
  timeout: number = 10000
): Promise<void> {
  await page.waitForResponse(
    (response) => {
      if (typeof urlPattern === 'string') {
        return response.url().includes(urlPattern);
      }
      return urlPattern.test(response.url());
    },
    { timeout }
  );
}

/**
 * Navigate to a patient detail page
 * 
 * @param page - Playwright page object
 * @param patientIndex - Index of the patient card to click (0-based)
 */
export async function navigateToPatientDetail(page: Page, patientIndex: number = 0): Promise<void> {
  // Ensure we're on the dashboard
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  // Wait for patient cards to load
  const patientCards = page.locator('[data-testid^="patient-card"]');
  await expect(patientCards.first()).toBeVisible();

  // Click on the specified patient card
  await patientCards.nth(patientIndex).click();

  // Wait for navigation to patient detail page
  await expect(page).toHaveURL(/\/patient\/.+/);
}

/**
 * Navigate to the Command Center
 * 
 * @param page - Playwright page object
 */
export async function navigateToCommandCenter(page: Page): Promise<void> {
  const commandCenterButton = page.locator('[data-testid="button-command-center"]');
  
  if (await commandCenterButton.isVisible().catch(() => false)) {
    await commandCenterButton.click();
    await expect(page).toHaveURL(/\/command-center/);
  } else {
    // Direct navigation fallback
    await page.goto('/command-center');
  }
  
  await page.waitForLoadState('networkidle');
}

/**
 * Navigate to the Settings page
 * 
 * @param page - Playwright page object
 */
export async function navigateToSettings(page: Page): Promise<void> {
  // Try to find settings button/link
  const settingsButton = page.locator('[data-testid="settings-button"], a[href="/settings"], button:has-text("Settings")');
  
  if (await settingsButton.isVisible().catch(() => false)) {
    await settingsButton.click();
  } else {
    // Direct navigation fallback
    await page.goto('/settings');
  }
  
  await page.waitForLoadState('networkidle');
}

/**
 * Take a screenshot with a descriptive name
 * 
 * @param page - Playwright page object
 * @param name - Screenshot name
 */
export async function takeScreenshot(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: `test-results/screenshots/${name}.png`, fullPage: true });
}

/**
 * Check if an element is visible with retry
 * 
 * @param page - Playwright page object
 * @param selector - Element selector
 * @param timeout - Maximum time to wait
 */
export async function isElementVisible(
  page: Page,
  selector: string,
  timeout: number = 5000
): Promise<boolean> {
  try {
    await page.locator(selector).waitFor({ state: 'visible', timeout });
    return true;
  } catch {
    return false;
  }
}

/**
 * Get text content from an element safely
 * 
 * @param page - Playwright page object
 * @param selector - Element selector
 */
export async function getTextContent(page: Page, selector: string): Promise<string | null> {
  const element = page.locator(selector);
  if (await element.isVisible().catch(() => false)) {
    return element.textContent();
  }
  return null;
}

/**
 * Simulate network offline state
 * 
 * @param page - Playwright page object
 */
export async function goOffline(page: Page): Promise<void> {
  await page.context().setOffline(true);
}

/**
 * Restore network online state
 * 
 * @param page - Playwright page object
 */
export async function goOnline(page: Page): Promise<void> {
  await page.context().setOffline(false);
}

/**
 * Wait for toast notification to appear
 * 
 * @param page - Playwright page object
 * @param text - Expected text in the toast
 * @param timeout - Maximum time to wait
 */
export async function waitForToast(
  page: Page,
  text: string | RegExp,
  timeout: number = 5000
): Promise<void> {
  const toastLocator = page.locator('[data-testid="toast"], [role="alert"], .toast');
  await expect(toastLocator.filter({ hasText: text })).toBeVisible({ timeout });
}
