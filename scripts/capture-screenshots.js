#!/usr/bin/env node
/**
 * Screenshot Capture Script for README Documentation
 * 
 * This script captures screenshots of the Patient Deterioration Prediction System
 * for use in the README and documentation.
 * 
 * Prerequisites:
 * 1. Install Playwright browsers: npx playwright install chromium
 * 2. Start the development server: npm run dev
 * 
 * Usage:
 * node scripts/capture-screenshots.js
 * 
 * Or run via npm:
 * npm run capture-screenshots
 */

const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const SCREENSHOTS_DIR = path.join(__dirname, '..', 'docs', 'screenshots');
const BASE_URL = process.env.BASE_URL || 'http://localhost:5000';

async function captureScreenshots() {
    // Ensure screenshots directory exists
    if (!fs.existsSync(SCREENSHOTS_DIR)) {
        fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    }

    console.log('🚀 Starting screenshot capture...');
    console.log(`📁 Screenshots will be saved to: ${SCREENSHOTS_DIR}`);
    console.log(`🌐 Using base URL: ${BASE_URL}`);

    const browser = await chromium.launch();
    const context = await browser.newContext({
        viewport: { width: 1440, height: 900 }
    });
    const page = await context.newPage();

    try {
        // Capture Dashboard Screenshot
        console.log('\n📸 Capturing dashboard screenshot...');
        await page.goto(BASE_URL);
        await page.waitForLoadState('networkidle');
        await page.waitForSelector('[data-testid^="patient-card"]', { timeout: 30000 });
        await page.waitForTimeout(1000); // Wait for animations
        await page.screenshot({
            path: path.join(SCREENSHOTS_DIR, 'dashboard.png'),
            fullPage: false
        });
        console.log('✅ Dashboard screenshot saved');

        // Capture Patient Detail Screenshot
        console.log('\n📸 Capturing patient detail screenshot...');
        await page.click('[data-testid^="patient-card"]');
        await page.waitForURL(/\/patient\/.+/);
        await page.waitForLoadState('networkidle');
        await page.waitForSelector('[data-testid="card-patient-info"]', { timeout: 30000 });
        await page.waitForTimeout(1000); // Wait for animations
        await page.screenshot({
            path: path.join(SCREENSHOTS_DIR, 'patient-detail.png'),
            fullPage: false
        });
        console.log('✅ Patient detail screenshot saved');

        // Capture Alert Panel Screenshot
        console.log('\n📸 Capturing alert panel screenshot...');
        await page.goto(BASE_URL);
        await page.waitForLoadState('networkidle');
        await page.waitForSelector('[data-testid="panel-alerts"]', { timeout: 30000 });
        await page.waitForTimeout(1000); // Wait for animations
        const alertPanel = await page.$('[data-testid="panel-alerts"]');
        await alertPanel.screenshot({
            path: path.join(SCREENSHOTS_DIR, 'alert-panel.png')
        });
        console.log('✅ Alert panel screenshot saved');

        console.log('\n🎉 All screenshots captured successfully!');
        console.log(`📁 Screenshots saved to: ${SCREENSHOTS_DIR}`);

    } catch (error) {
        console.error('\n❌ Error capturing screenshots:', error.message);
        console.log('\nTroubleshooting tips:');
        console.log('1. Make sure the development server is running: npm run dev');
        console.log('2. Make sure Playwright browsers are installed: npx playwright install chromium');
        console.log('3. Check that the application is accessible at:', BASE_URL);
        process.exit(1);
    } finally {
        await browser.close();
    }
}

captureScreenshots();
