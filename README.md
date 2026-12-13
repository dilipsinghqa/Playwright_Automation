# EaglVu Login Automation (Playwright + TypeScript)

End-to-end tests for the login flow of **Saviant EaglVu**:
`https://eaglvu.saviantconsulting.com/Account/SignOutCallback`

## How login works (observed)

1. The entry URL shows "You have successfully signed out." and a **Login** link.
2. **Login** goes to `/Account/Login`, which redirects (302) to **Microsoft Entra ID** (`login.microsoftonline.com`).
3. Entra step 1 asks for the email, then **Next**. Step 2 asks for the password, then **Sign in**.
4. Entra may then show "Stay signed in?" (the tests click **No**) and may ask for MFA.
5. Entra posts the user back to the app origin.

Protected routes such as `/Dashboard` redirect anonymous users to the login page.

## Project structure

```
pages/LoginPage.ts    Page object: entry page and Microsoft sign-in (locators and actions)
pages/AppPage.ts      Page object: app pages, authenticated and protected-route checks
utils/testData.ts     Env-based config, credential helpers, expected messages
utils/loginDataProvider.ts   Data provider: valid/invalid credential rows
tests/login.spec.ts   Login page UI and access-control tests
tests/loginDataDriven.spec.ts  One test per data provider row
playwright.config.ts  Runner config: HTML report, screenshots, video, traces, en-US locale
.env.example          Template for local credentials (copy to .env)
```

## Setup

```bash
npm install
npx playwright install
cp .env.example .env    # then edit .env
```

`.env`:

```
BASE_URL=https://eaglvu.saviantconsulting.com/Account/SignOutCallback
USERNAME=your_test_username      # Entra ID email of an approved test account
PASSWORD=your_test_password
# PROTECTED_PATH=/Dashboard      # optional
```

- `.env` is git-ignored. Never commit real credentials. On CI, supply `USERNAME` and `PASSWORD` as secrets.
- The test account **must not require MFA**. Automated login cannot complete an MFA prompt, and the test fails with a clear message if one appears.
- `USERNAME` is only used if it is an email address. This stops the OS `USERNAME` variable (your local login name) from being submitted by mistake. `.env` values override OS variables.

## Run

```bash
npx playwright test                              # all tests (headless)
npx playwright test tests/login.spec.ts --headed # watch it run
npx playwright show-report                       # open the HTML report
npm run typecheck                                # TypeScript check
```

Without credentials, the 4 tests that need a real account are **skipped**, and the rest run normally.

## Data provider (valid and invalid credentials)

Edit `utils/loginDataProvider.ts`. Each row of `loginTestData` becomes its own test:

```ts
{ title: 'valid credentials (second account)', username: fromEnv('USERNAME_2'), password: fromEnv('PASSWORD_2'), expected: 'home' },
{ title: 'non-existent username', username: 'nobody@saviantconsulting.com', password: 'x', expected: 'error', errorMessage: messages.unknownUsername },
```

- `expected: 'home'` logs in and asserts the authenticated homepage (on EaglVu, title "Saviant EaglVu", no Login link) and access to `PROTECTED_PATH`.
- `expected: 'error'` asserts the Microsoft warning text matches `errorMessage` and that the user stays on the sign-in page.
- Real passwords go in `.env` and are read with `fromEnv('VAR')`. If a value is missing, that row is skipped.
- Set `countsTowardLockout: true` on wrong-password rows for real accounts. Those rows are never retried.

## Scenarios

| Area | Test | Needs credentials |
|---|---|---|
| UI | Login page loads (Entra ID sign-in) | no |
| UI | Username/email field displayed and editable | no |
| UI | Login (Next) button visible and enabled | no |
| UI | Password field and Sign in button shown after a valid username | yes (username only) |
| Positive | Valid login, then authenticated, then landing page, then protected page accessible | yes |
| Negative | Empty credentials show "Enter a valid email address…" | no |
| Negative | Non-existent username shows "This username may be incorrect…" | no |
| Negative | Password only is not possible (password field hidden until username accepted) | no |
| Negative | Username only (empty password) shows "Please enter your password." | yes (username only) |
| Negative | Wrong password shows "Your account or password is incorrect." | yes (username only) |
| Access | Entry URL shows signed-out message and Login link | no |
| Access | Anonymous access to `/Dashboard` redirects to Microsoft sign-in | no |

## Account lockout safety

- The wrong-password test makes **one** attempt per run and is excluded from retries.
- The invalid-username test uses a non-existent address, so no real account is affected.
- Only Chromium is enabled by default, so each run logs in once instead of once per browser.

## Debugging

- Failure artifacts (screenshot, video, `error-context.md`) are in `test-results/`.
- A trace is recorded on the first retry: `npx playwright show-trace <path>/trace.zip`.
