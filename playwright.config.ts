import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
    testDir: './e2e',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    /* Global timeout for each test - increased for CI stability */
    timeout: 60000,
    /* Expect timeout for assertions */
    expect: {
        timeout: 10000,
    },
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 1 : undefined,
    reporter: 'html',
    use: {
        baseURL: 'http://localhost:5000',
        /* Action timeout for clicks, fills, etc. */
        actionTimeout: 15000,
        /* Navigation timeout for page.goto, etc. */
        navigationTimeout: 30000,
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
        /* Video capture on failure for debugging */
        video: 'retain-on-failure',
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] },
        },
        {
            name: 'firefox',
            use: { ...devices['Desktop Firefox'] },
        },
        {
            name: 'webkit',
            use: { ...devices['Desktop Safari'] },
        },
    ],
    webServer: {
        command: 'npm run dev',
        url: 'http://localhost:5000',
        reuseExistingServer: true, // Always reuse existing server to avoid Windows env var issues
        timeout: 120000,
    },
});
