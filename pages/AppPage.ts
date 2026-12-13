import { expect, type Locator, type Page, type Response } from '@playwright/test';
import { APP_ORIGIN, IDP_HOST } from '../utils/testData';
import { PAGE_LOAD_TIMEOUT } from '../utils/pageLoad';

/**
 * Page Object for EaglVu application pages (public home and protected routes).
 */
export class AppPage {
  readonly page: Page;
  readonly loginLink: Locator;

  constructor(page: Page) {
    this.page = page;
    // Rendered only for anonymous visitors.
    this.loginLink = page.getByRole('link', { name: 'Login', exact: true });
  }

  /** Navigate to a path on the application origin, e.g. "/Dashboard", and wait until it has loaded. */
  async goto(path: string): Promise<Response | null> {
    const response = await this.page.goto(new URL(path, APP_ORIGIN).toString(), {
      waitUntil: 'domcontentloaded',
      timeout: PAGE_LOAD_TIMEOUT,
    });
    await this.page.waitForLoadState('load', { timeout: PAGE_LOAD_TIMEOUT });
    return response;
  }

  /** Assert the browser is on the app (not the identity provider) with an authenticated session. */
  async expectAuthenticated(): Promise<void> {
    await expect(this.page).toHaveURL((url) => url.origin === APP_ORIGIN);
    await expect(this.page).not.toHaveURL(/\/Account\/(Login|SignOutCallback)/i);
    await expect(this.loginLink).toBeHidden();
  }

  /** Assert the authenticated EaglVu homepage is shown after login. */
  async expectHomePage(): Promise<void> {
    await this.expectAuthenticated();
    await expect(this.page).toHaveTitle(/Saviant EaglVu/i);
  }

  /** Assert a protected path opens directly without bouncing to the login page. */
  async expectCanAccess(path: string): Promise<void> {
    const response = await this.goto(path);
    expect(response, `No response when opening ${path}`).not.toBeNull();
    expect(response!.status(), `Unexpected HTTP status for ${path}`).toBeLessThan(400);
    await expect(this.page).toHaveURL((url) => url.origin === APP_ORIGIN && url.pathname.startsWith(path));
    await expect(this.loginLink).toBeHidden();
  }

  /** Assert the current page was redirected to the Microsoft sign-in page. */
  async expectRedirectedToIdentityProvider(): Promise<void> {
    await expect(this.page).toHaveURL((url) => url.host === IDP_HOST, { timeout: PAGE_LOAD_TIMEOUT });
  }
}
