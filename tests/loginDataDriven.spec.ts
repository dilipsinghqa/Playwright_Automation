import { test } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { AppPage } from '../pages/AppPage';
import { PROTECTED_PATH } from '../utils/testData';
import { loginTestData } from '../utils/loginDataProvider';

const MISSING_DATA_REASON =
  'Credential not configured for this data row. Set the referenced variables in .env (see .env.example).';

test.describe('Login - data driven', () => {
  for (const data of loginTestData) {
    test.describe(data.title, () => {
      if (data.countsTowardLockout) {
        // Never retry: each attempt counts toward Entra ID smart lockout for the real account.
        test.describe.configure({ retries: 0 });
      }

      const outcome = data.expected === 'home' ? 'should log in and show the homepage' : 'should show a warning error';

      test(outcome, async ({ page }) => {
        test.skip(data.username === undefined || data.password === undefined, MISSING_DATA_REASON);
        const loginPage = new LoginPage(page);
        const appPage = new AppPage(page);

        await test.step('Open the login page', async () => {
          await loginPage.open();
        });

        if (data.expected === 'home') {
          await test.step('Log in with valid credentials', async () => {
            await loginPage.login({ username: data.username!, password: data.password! });
          });
          await test.step('Assert the authenticated homepage', async () => {
            await appPage.expectHomePage();
          });
          await test.step(`Assert protected page ${PROTECTED_PATH} is accessible`, async () => {
            await appPage.expectCanAccess(PROTECTED_PATH);
          });
        } else {
          await test.step('Submit the invalid credentials', async () => {
            await loginPage.submitCredentials(data.username!, data.password!);
          });
          await test.step('Assert the warning error and that the user stays on the sign-in page', async () => {
            await loginPage.expectErrorMessage(data.errorMessage);
            await appPage.expectRedirectedToIdentityProvider();
          });
        }
      });
    });
  }
});
