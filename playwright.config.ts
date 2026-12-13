import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';

/**
 * Load .env. `override: true` makes .env win over OS-level variables such as
 * USERNAME, which Windows (and some shells) set to the local login name.
 */
dotenv.config({ override: true, quiet: true });

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests',

  /* The Microsoft Entra ID round trip can be slow. */
  timeout: 120_000,
  expect: { timeout: 10_000 },

  /* Fail the build on CI if test.only was left in the source code. */
  forbidOnly: !!process.env.CI,

  /* Retries enable trace capture ("on-first-retry"). Lockout-sensitive tests opt out. */
  retries: process.env.CI ? 2 : 1,

  /* Keep load on the shared identity provider low. */
  fullyParallel: false,
  workers: process.env.CI ? 1 : 2,

  /* Console logs, the Playwright HTML report and Allure results (see README: Allure report). */
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    [
      'allure-playwright',
      {
        resultsDir: 'allure-results',
        detail: true,
        suiteTitle: true,
        environmentInfo: {
          Application: process.env.BASE_URL || 'https://eaglvu.saviantconsulting.com',
          Browser: process.env.BROWSER_CHANNEL || 'chromium',
          Node: process.version,
          OS: process.platform,
        },
      },
    ],
  ],

  outputDir: 'test-results',

  use: {
    /* Force English so Entra ID labels and messages match the locators. */
    locale: 'en-US',
    actionTimeout: 15_000,
    navigationTimeout: 45_000,

    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  /*
   * Chromium only by default: every browser project repeats real logins against
   * the production identity provider. Uncomment others when needed.
   */
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        /* BROWSER_CHANNEL=chrome runs in the installed Google Chrome instead of bundled Chromium. */
        channel: process.env.BROWSER_CHANNEL || undefined,
        /* SLOWMO=<ms> pauses between actions so a headed run is easy to follow. */
        launchOptions: { slowMo: Number(process.env.SLOWMO) || 0 },
      },
    },
    // { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    // { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
