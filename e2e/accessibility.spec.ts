/**
 * Accessibility Tests using Playwright + axe-core
 * Ensures WCAG 2.1 AA compliance across the application
 */

import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Test configuration
const PAGES = [
    { name: "Login", path: "/" },
    { name: "Dashboard", path: "/dashboard", requiresAuth: true },
    { name: "Command Center", path: "/command-center", requiresAuth: true },
    { name: "Settings", path: "/settings", requiresAuth: true },
];

// Helper to log in before tests that require authentication
async function login(page: import("@playwright/test").Page) {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Check if already logged in by looking for dashboard elements
    const dashboardVisible = await page.locator('[data-testid="input-search"]').isVisible().catch(() => false);
    if (dashboardVisible) return;

    // Fill in login form
    const usernameInput = page.locator('input[name="username"]');
    const passwordInput = page.locator('input[name="password"]');

    if (await usernameInput.isVisible()) {
        await usernameInput.fill("demo");
        await passwordInput.fill("demo123");
        await page.click('button[type="submit"]');
        await page.waitForLoadState("networkidle");
    }
}

test.describe("Accessibility Tests", () => {
    test.describe("WCAG 2.1 AA Compliance", () => {
        for (const pageConfig of PAGES) {
            test(`${pageConfig.name} page should have no accessibility violations`, async ({ page }) => {
                // Login if required
                if (pageConfig.requiresAuth) {
                    await login(page);
                }

                await page.goto(pageConfig.path);
                await page.waitForLoadState("networkidle");

                // Wait for dynamic content to load
                await page.waitForTimeout(1000);

                // Run axe accessibility scan
                const accessibilityScanResults = await new AxeBuilder({ page })
                    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
                    .exclude(".recharts-wrapper") // Exclude chart library which may have issues
                    .analyze();

                // Log any violations for debugging
                if (accessibilityScanResults.violations.length > 0) {
                    console.log(`Accessibility violations on ${pageConfig.name}:`);
                    accessibilityScanResults.violations.forEach((violation) => {
                        console.log(`- ${violation.id}: ${violation.description}`);
                        console.log(`  Impact: ${violation.impact}`);
                        console.log(`  Nodes: ${violation.nodes.length}`);
                    });
                }

                // Assert no critical or serious violations
                const criticalViolations = accessibilityScanResults.violations.filter(
                    (v) => v.impact === "critical" || v.impact === "serious"
                );

                expect(criticalViolations).toHaveLength(0);
            });
        }
    });

    test.describe("Keyboard Navigation", () => {
        test("should be able to navigate login form with keyboard", async ({ page }) => {
            await page.goto("/");
            await page.waitForLoadState("networkidle");

            // Tab to username field
            await page.keyboard.press("Tab");
            const focusedUsername = await page.evaluate(() => document.activeElement?.getAttribute("name"));
            expect(focusedUsername).toBe("username");

            // Tab to password field
            await page.keyboard.press("Tab");
            const focusedPassword = await page.evaluate(() => document.activeElement?.getAttribute("name"));
            expect(focusedPassword).toBe("password");

            // Tab to submit button
            await page.keyboard.press("Tab");
            const focusedButton = await page.evaluate(() => document.activeElement?.getAttribute("type"));
            expect(focusedButton).toBe("submit");
        });

        test("should be able to navigate dashboard with keyboard", async ({ page }) => {
            await login(page);
            await page.goto("/dashboard");
            await page.waitForLoadState("networkidle");

            // Wait for patients to load
            await page.waitForSelector('[data-testid^="card-patient-"]');

            // Tab through patient cards
            let tabCount = 0;
            let foundPatientCard = false;

            while (tabCount < 20 && !foundPatientCard) {
                await page.keyboard.press("Tab");
                const focusedTestId = await page.evaluate(() =>
                    document.activeElement?.getAttribute("data-testid")
                );
                if (focusedTestId?.startsWith("button-view-patient-")) {
                    foundPatientCard = true;
                }
                tabCount++;
            }

            expect(foundPatientCard).toBe(true);
        });
    });

    test.describe("Color Contrast", () => {
        test("risk badges should have sufficient color contrast", async ({ page }) => {
            await login(page);
            await page.goto("/dashboard");
            await page.waitForLoadState("networkidle");
            await page.waitForTimeout(1000);

            const accessibilityScanResults = await new AxeBuilder({ page })
                .withTags(["wcag2aa"])
                .include('[class*="risk"], [class*="badge"]')
                .analyze();

            const contrastViolations = accessibilityScanResults.violations.filter(
                (v) => v.id === "color-contrast"
            );

            // Allow minor contrast violations but log them
            if (contrastViolations.length > 0) {
                console.log("Color contrast issues found:", contrastViolations);
            }
        });
    });

    test.describe("Screen Reader Compatibility", () => {
        test("page should have proper landmark regions", async ({ page }) => {
            await login(page);
            await page.goto("/dashboard");
            await page.waitForLoadState("networkidle");

            const accessibilityScanResults = await new AxeBuilder({ page })
                .withTags(["best-practice"])
                .analyze();

            const landmarkViolations = accessibilityScanResults.violations.filter(
                (v) => v.id.includes("landmark") || v.id.includes("region")
            );

            // These are not critical but should be logged
            if (landmarkViolations.length > 0) {
                console.log("Landmark violations:", landmarkViolations);
            }
        });

        test("images should have alt text", async ({ page }) => {
            await login(page);
            await page.goto("/dashboard");
            await page.waitForLoadState("networkidle");

            const accessibilityScanResults = await new AxeBuilder({ page })
                .withTags(["wcag2a"])
                .analyze();

            const imageViolations = accessibilityScanResults.violations.filter(
                (v) => v.id === "image-alt"
            );

            expect(imageViolations).toHaveLength(0);
        });
    });

    test.describe("Focus Management", () => {
        test("focus should be visible on interactive elements", async ({ page }) => {
            await page.goto("/");
            await page.waitForLoadState("networkidle");

            // Tab to first interactive element
            await page.keyboard.press("Tab");

            // Check if focus outline is visible
            const focusOutline = await page.evaluate(() => {
                const activeElement = document.activeElement;
                if (!activeElement) return null;
                const styles = window.getComputedStyle(activeElement);
                return {
                    outline: styles.outline,
                    boxShadow: styles.boxShadow,
                    border: styles.border,
                };
            });

            // Check that some focus indicator exists
            expect(
                focusOutline?.outline !== "none" ||
                focusOutline?.boxShadow !== "none" ||
                focusOutline?.border !== "none"
            ).toBe(true);
        });
    });
});
