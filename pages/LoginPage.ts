import { expect, type Locator, type Page } from '@playwright/test';
import { APP_ORIGIN, BASE_URL, IDP_HOST, type Credentials } from '../utils/testData';
import { expectPageLoaded, PAGE_LOAD_TIMEOUT } from '../utils/pageLoad';

/** Possible states the browser can land in after submitting a password. */
type LoginOutcome = 'app' | 'staySignedIn' | 'mfa' | 'error';

/**
 * Page Object for the EaglVu login flow.
 *
 * Observed flow (inspected live):
 *   1. BASE_URL (/Account/SignOutCallback) -> landing page with a "Login" link
 *   2. "Login" -> /Account/Login -> 302 -> login.microsoftonline.com (Microsoft Entra ID)
 *   3. Entra step 1: email textbox + "Next"
 *   4. Entra step 2: password field + "Sign in"
 *   5. Optional "Stay signed in?" prompt, optional MFA, then POST back to the app origin
 */
export class LoginPage {
  readonly page: Page;

  // ---- App entry page (sign-out callback) ----
  readonly appLoginLink: Locator;

  // ---- Microsoft Entra ID sign-in ----
  readonly signInHeading: Locator;
  readonly usernameInput: Locator;
  readonly nextButton: Locator;
  readonly passwordInput: Locator;
  readonly signInButton: Locator;
  readonly errorMessage: Locator;

  // ---- Post-password prompts ----
  readonly staySignedInHeading: Locator;
  readonly staySignedInNoButton: Locator;
  readonly mfaIndicator: Locator;

  constructor(page: Page) {
    this.page = page;

    this.appLoginLink = page.getByRole('link', { name: 'Login', exact: true });

    this.signInHeading = page.getByRole('heading', { name: 'Sign in', level: 1 });
    this.usernameInput = page.getByRole('textbox', { name: /Enter your email, phone, or Skype/i });
    this.nextButton = page.getByRole('button', { name: 'Next', exact: true });
    // Password inputs have no ARIA role and Entra sets their label dynamically per user,
    // so the stable `name` attribute is used. On the username step Entra keeps an
    // off-screen, aria-hidden password "prefill" decoy, which is excluded here.
    this.passwordInput = page.locator('input[name="passwd"][type="password"]:not([aria-hidden="true"])');
    this.signInButton = page.getByRole('button', { name: 'Sign in', exact: true });
    // Entra renders validation errors inside a role="alert" live region whose box has zero
    // height (the message div is floated), so target the visible message text within it.
    this.errorMessage = page.getByRole('alert').getByText(/\w/).filter({ visible: true }).first();

    this.staySignedInHeading = page.getByRole('heading', { name: /Stay signed in\?/i });
    this.staySignedInNoButton = page.getByRole('button', { name: 'No', exact: true });
    this.mfaIndicator = page.getByRole('heading', {
      name: /Approve sign in request|Enter code|Verify your identity|More information required|Action Required/i,
    });
  }

  /** Open the application entry URL (the sign-out callback page) and wait until it has loaded. */
  async gotoEntryPage(): Promise<void> {
    const response = await this.page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: PAGE_LOAD_TIMEOUT });
    await expectPageLoaded(this.page, 'App entry page', this.appLoginLink, response);
  }

  /** Click the app's "Login" link and wait for the Microsoft sign-in form. */
  async openLoginFromEntryPage(): Promise<void> {
    await this.appLoginLink.click();
    await this.expectOnSignInPage();
  }

  /** Full navigation: entry page -> Microsoft sign-in form. */
  async open(): Promise<void> {
    await this.gotoEntryPage();
    await this.openLoginFromEntryPage();
  }

  async expectOnSignInPage(): Promise<void> {
    await this.page.waitForURL((url) => url.host === IDP_HOST, {
      waitUntil: 'domcontentloaded',
      timeout: PAGE_LOAD_TIMEOUT,
    });
    await expectPageLoaded(this.page, 'Microsoft sign-in page', this.usernameInput);
    await expect(this.signInHeading).toBeVisible();
    await expect(this.usernameInput).toBeVisible();
  }

  async enterUsername(username: string): Promise<void> {
    await this.usernameInput.fill(username);
  }

  async clickNext(): Promise<void> {
    await this.nextButton.click();
  }

  /** Step 1: submit the username and wait for the password step. */
  async submitUsernameAndWaitForPassword(username: string): Promise<void> {
    await this.enterUsername(username);
    await this.clickNext();
    await expect(
      this.passwordInput,
      `Password step did not appear for "${username}". Is it a valid account in this tenant?`,
    ).toBeVisible();
  }

  async enterPassword(password: string): Promise<void> {
    await this.passwordInput.fill(password);
  }

  async clickSignIn(): Promise<void> {
    await this.signInButton.click();
  }

  async expectErrorMessage(expected: RegExp): Promise<void> {
    await expect(this.errorMessage).toBeVisible();
    await expect(this.errorMessage).toHaveText(expected);
  }

  /**
   * Complete the whole login flow with the given credentials and wait until the
   * browser is back on the application origin. Throws a descriptive error for
   * MFA prompts or credential errors instead of timing out silently.
   */
  async login({ username, password }: Credentials): Promise<void> {
    await this.submitUsernameAndWaitForPassword(username);
    await this.enterPassword(password);
    await this.clickSignIn();
    await this.waitForSuccessfulLogin();
  }

  /**
   * Submit any username/password pair through Entra's two-step form, without asserting
   * the result. If the username is rejected on step 1 (error shown, no password field),
   * the password step is skipped, the way a real user would be stopped there.
   */
  async submitCredentials(username: string, password: string): Promise<void> {
    await this.enterUsername(username);
    await this.clickNext();
    await expect(this.passwordInput.or(this.errorMessage)).toBeVisible();

    if (await this.errorMessage.isVisible()) {
      return;
    }
    await this.enterPassword(password);
    await this.clickSignIn();
  }

  /** After Sign in: handle "Stay signed in?", fail fast on MFA/errors, wait for the app. */
  async waitForSuccessfulLogin(): Promise<void> {
    let outcome = await this.waitForLoginOutcome();

    if (outcome === 'staySignedIn') {
      // Do not persist the session beyond the test.
      await this.staySignedInNoButton.click();
      outcome = await this.waitForLoginOutcome();
    }

    if (outcome === 'mfa') {
      throw new Error(
        'Multi-factor authentication was requested. Automated login needs a dedicated test ' +
          'account that is excluded from MFA / Conditional Access.',
      );
    }
    if (outcome === 'error') {
      const text = (await this.errorMessage.textContent())?.trim();
      throw new Error(`Microsoft sign-in rejected the credentials: "${text}"`);
    }

    await this.page.waitForLoadState('load', { timeout: PAGE_LOAD_TIMEOUT });
  }

  /** Wait for whichever post-password state appears first. */
  private async waitForLoginOutcome(timeout = 45_000): Promise<LoginOutcome> {
    return Promise.race<LoginOutcome>([
      this.page.waitForURL((url) => url.origin === APP_ORIGIN, { timeout }).then(() => 'app' as const),
      this.staySignedInHeading.waitFor({ timeout }).then(() => 'staySignedIn' as const),
      this.mfaIndicator.waitFor({ timeout }).then(() => 'mfa' as const),
      this.errorMessage.waitFor({ timeout }).then(() => 'error' as const),
    ]);
  }
}
