import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { AppPage } from '../pages/AppPage';
import { IDP_HOST, PROTECTED_PATH, CREDENTIALS_MISSING_REASON, getUsername } from '../utils/testData';
import { step } from '../utils/step';

const username = getUsername();

test.describe('Login page - UI', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await step(page, 'Open the login page', async () => {
      await loginPage.open();
    });
  });

  test('should load the login page successfully from the application entry URL', async ({ page }) => {
    await step(page, 'Assert the Microsoft sign-in page is shown', async () => {
      await expect(page).toHaveURL((url) => url.host === IDP_HOST);
      await expect(page).toHaveTitle(/Sign in to your account/i);
      await expect(loginPage.signInHeading).toBeVisible();
    });
  });

  test('should display the username/email field', async ({ page }) => {
    await step(page, 'Assert the email field is visible and editable', async () => {
      await expect(loginPage.usernameInput).toBeVisible();
      await expect(loginPage.usernameInput).toBeEditable();
      await expect(loginPage.usernameInput).toHaveAttribute('placeholder', 'Email, phone, or Skype');
    });
  });

  test('should display the Login (Next) button and it should be enabled', async ({ page }) => {
    await step(page, 'Assert the Next button is visible and enabled', async () => {
      await expect(loginPage.nextButton).toBeVisible();
      await expect(loginPage.nextButton).toBeEnabled();
    });
  });

  test('should display the password field and Sign in button after a valid username', async ({ page }) => {
    test.skip(!username, CREDENTIALS_MISSING_REASON);

    await step(page, 'Submit a valid username', async () => {
      await loginPage.submitUsernameAndWaitForPassword(username!);
    });
    await step(page, 'Assert the password field and Sign in button', async () => {
      await expect(loginPage.passwordInput).toBeEditable();
      await expect(loginPage.signInButton).toBeVisible();
      await expect(loginPage.signInButton).toBeEnabled();
    });
  });
});

// Valid and invalid credential scenarios are data driven: see tests/loginDataDriven.spec.ts
// and utils/loginDataProvider.ts.

test.describe('Access control - unauthenticated user', () => {
  test('should show the entry page with a Login link at the entry URL', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await step(page, 'Open the app entry page', async () => {
      await loginPage.gotoEntryPage();
    });
    await step(page, 'Assert the Login link points to /Account/Login', async () => {
      await expect(loginPage.appLoginLink).toBeVisible();
      await expect(loginPage.appLoginLink).toHaveAttribute('href', '/Account/Login');
    });
  });

  test(`should redirect to Microsoft sign-in when opening protected page ${PROTECTED_PATH}`, async ({ page }) => {
    const appPage = new AppPage(page);
    const loginPage = new LoginPage(page);

    await step(page, `Open protected page ${PROTECTED_PATH} while logged out`, async () => {
      await appPage.goto(PROTECTED_PATH);
    });
    await step(page, 'Assert redirect to the Microsoft sign-in page', async () => {
      await appPage.expectRedirectedToIdentityProvider();
      await loginPage.expectOnSignInPage();
    });
  });
});
