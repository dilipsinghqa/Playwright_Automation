import { test, type Page } from '@playwright/test';

/**
 * Run a test step and attach a screenshot of the page when it ends, whether it
 * passed or failed. The screenshot is attached inside the step, so it appears under
 * that step in the Allure and Playwright HTML reports.
 *
 * Usage:
 *   await step(page, 'Open the login page', async () => {
 *     await loginPage.open();
 *   });
 */
export async function step<T>(page: Page, name: string, body: () => Promise<T>): Promise<T> {
  return test.step(name, async () => {
    let status = 'passed';
    try {
      return await body();
    } catch (error) {
      status = 'failed';
      throw error;
    } finally {
      await attachScreenshot(page, `${status.toUpperCase()} - ${name}`);
    }
  });
}

/** Attach a full-page screenshot to the current step. Never fails the test itself. */
export async function attachScreenshot(page: Page, name: string): Promise<void> {
  if (page.isClosed()) {
    return;
  }
  try {
    const body = await page.screenshot({ fullPage: true, timeout: 10_000 });
    await test.info().attach(name, { body, contentType: 'image/png' });
  } catch {
    // A screenshot problem (e.g. page navigating away) must not hide the real test result.
  }
}
