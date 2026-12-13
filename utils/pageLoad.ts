import { expect, type Locator, type Page, type Response } from '@playwright/test';

/** How long to wait for a page to finish loading (the app and Entra ID can be slow). */
export const PAGE_LOAD_TIMEOUT = 45_000;

/**
 * Validate that a page has fully loaded before any test assertions run:
 *   1. the navigation response (when there is one) is not an HTTP error,
 *   2. the browser has fired the `load` event,
 *   3. the element that identifies the page is visible.
 */
export async function expectPageLoaded(
  page: Page,
  pageName: string,
  readyIndicator: Locator,
  response?: Response | null,
): Promise<void> {
  if (response) {
    expect(response.status(), `${pageName} returned HTTP ${response.status()} (${response.url()})`).toBeLessThan(400);
  }
  await page.waitForLoadState('load', { timeout: PAGE_LOAD_TIMEOUT });
  await expect(readyIndicator, `${pageName} did not finish loading`).toBeVisible({ timeout: PAGE_LOAD_TIMEOUT });
}
