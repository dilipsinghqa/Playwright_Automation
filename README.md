# EaglVu Login Automation

Automated end-to-end tests for the login flow of **Saviant EaglVu** (`https://eaglvu.saviantconsulting.com`), built with [Playwright](https://playwright.dev) and TypeScript.

The tests check that the login page loads correctly, that valid users can sign in, that invalid credentials show the right error message, and that protected pages are not reachable without logging in.

---

## Quick start

**Prerequisites:** [Node.js](https://nodejs.org) 20 or later, and a Microsoft test account for EaglVu that does **not** use multi-factor authentication (MFA).

```bash
# 1. Install dependencies and the Playwright browser
npm install
npx playwright install chromium

# 2. Create your local settings file, then edit it (see "Configuration" below)
cp .env.example .env

# 3. Run the tests
npm test

# 4. Open the HTML report
npm run report
```

---

## Configuration

All settings live in a `.env` file in the project root. `.env` is git-ignored, so your credentials stay on your machine.

| Variable | Required | Description |
|---|---|---|
| `USERNAME` | Yes, for login tests | Email address of the test account, e.g. `name@saviantconsulting.com` |
| `PASSWORD` | Yes, for login tests | Password of the test account |
| `BASE_URL` | No | Entry page of the app. Defaults to `https://eaglvu.saviantconsulting.com/Account/SignOutCallback` |
| `PROTECTED_PATH` | No | A page that requires login. Defaults to `/Dashboard` |
| `USERNAME_2`, `PASSWORD_2` | No | An optional second account for an extra login test |

Things to know:

- **`USERNAME` must be a full email address.** Any other value is ignored, so the tests aren't accidentally run with your computer's login name.
- **Write the password exactly as it is.** Don't add quotes or backslashes (`\`): `.env` reads every character literally.
- **Never put real credentials in the code** (for example in `utils/loginDataProvider.ts`). Keep them in `.env` only.
- If `USERNAME`/`PASSWORD` are missing, tests that need a real account are **skipped** (not failed). All other tests still run.

---

## Running tests

| Command | What it does |
|---|---|
| `npm test` | Runs all tests in the background (headless) |
| `npm run test:login` | Runs only the login page UI and access tests |
| `npm run test:headed` | Runs the login page tests in a visible browser window |
| `npm run test:chrome` | Runs all tests in your installed Google Chrome, slowed down so you can follow along |
| `npm run report` | Opens the HTML report of the last run |
| `npm run test:allure` | Runs all tests, then builds and opens the Allure report |
| `npm run allure:generate` | Builds the Allure report from the last run |
| `npm run allure:open` | Opens the Allure report in your browser |
| `npm run typecheck` | Checks the TypeScript code for errors |

To run a single test by name:

```bash
npx playwright test -g "should display the username/email field"
```

---

## Allure report

Every run also writes [Allure](https://allurereport.org) results to `allure-results/`. The Allure report shows each test broken into its steps, **with a screenshot taken at the end of every step**, passed or failed:

- `PASSED - <step name>`: how the page looked when the step succeeded
- `FAILED - <step name>`: how the page looked at the moment the step failed

Failed tests also include Playwright's video and error context.

```bash
npm run test:allure        # clean old results, run the tests, build and open the report
```

Or step by step:

```bash
npm run allure:clean       # remove results from earlier runs
npx playwright test        # run the tests (writes allure-results/)
npm run allure:generate    # build the report into allure-report/
npm run allure:open        # open it in your browser
```

Allure 3 runs on Node.js, so Java isn't needed.

### Adding steps with screenshots to a test

Use the `step` helper from `utils/step.ts` in place of `test.step`:

```ts
import { step } from '../utils/step';

await step(page, 'Submit a valid username', async () => {
  await loginPage.submitUsernameAndWaitForPassword(username);
});
```

---

## What is tested

| Area | Scenario | Needs an account |
|---|---|---|
| UI | Login page opens and shows the Microsoft sign-in form | No |
| UI | Email field is visible and editable | No |
| UI | **Next** button is visible and enabled | No |
| UI | Password field and **Sign in** button appear after a valid email | Yes (email only) |
| Login | Valid credentials log in, show the home page, and open `/Dashboard` | Yes |
| Error | Empty email shows *"Enter a valid email address…"* | No |
| Error | Password without email can't be submitted | No |
| Error | Malformed email shows a warning | No |
| Error | Unknown email shows *"This username may be incorrect…"* | No |
| Error | Valid email with empty password shows *"Please enter your password."* | Yes (email only) |
| Error | Valid email with wrong password shows *"Your account or password is incorrect."* | Yes |
| Access | Entry page shows a **Login** link | No |
| Access | Opening `/Dashboard` while logged out redirects to Microsoft sign-in | No |

---

## How the login flow works

The app uses Microsoft Entra ID (formerly Azure AD) for sign-in:

1. The entry page shows a **Login** link.
2. **Login** redirects to Microsoft's sign-in page (`login.microsoftonline.com`).
3. The user enters their email and clicks **Next**, then enters the password and clicks **Sign in**.
4. Microsoft may ask *"Stay signed in?"* (the tests answer **No**) or ask for MFA (the tests stop with a clear message).
5. Microsoft sends the user back to EaglVu, now logged in.

Before checking anything on a page, the tests wait for it to load fully. They confirm the server didn't return an error, wait for the browser's `load` event, and wait for the page's key element to be visible. A slow server therefore causes a short wait, not a false failure.

---

## Project structure

```
pages/                       Page objects: locators and actions for each page
  LoginPage.ts               Entry page and Microsoft sign-in steps
  AppPage.ts                 EaglVu pages after login, protected-page checks
tests/                       Test files
  login.spec.ts              Login page UI and access-control tests
  loginDataDriven.spec.ts    One test per row in the login data provider
utils/                       Shared helpers and test data
  testData.ts                Reads .env settings, expected error messages
  loginDataProvider.ts       List of valid/invalid login scenarios
  pageLoad.ts                "Wait until the page has loaded" check
  step.ts                    Test step helper that attaches a screenshot to every step
playwright.config.ts         Timeouts, retries, reports, browser settings
.env.example                 Template for your .env file
.github/workflows/           GitHub Actions pipeline
```

---

## Adding a login scenario

Open `utils/loginDataProvider.ts` and add a row to `loginTestData`. Each row automatically becomes its own test.

```ts
// Expect a successful login (credentials come from .env)
{
  title: 'valid credentials (second test account)',
  username: fromEnv('USERNAME_2'),
  password: fromEnv('PASSWORD_2'),
  expected: 'home',
},

// Expect an error message
{
  title: 'non-existent username',
  username: 'nobody@saviantconsulting.com',
  password: 'AnyPassword1!',
  expected: 'error',
  errorMessage: messages.unknownUsername,
},
```

- `expected: 'home'`: the test logs in and checks the home page.
- `expected: 'error'`: the test checks that Microsoft shows the message in `errorMessage`.
- `fromEnv('NAME')` takes the **name of a variable in `.env`**, never the actual email or password.
- Add `countsTowardLockout: true` to any row that submits a wrong password for a real account (see below).

---

## Protecting the test account from lockout

Microsoft locks an account after too many failed sign-ins. To avoid this:

- The wrong-password test runs **once per run** and is never retried.
- The unknown-email test uses an address that doesn't exist, so no real account is affected.
- Only Chromium runs by default, so each run logs in once instead of once per browser.
- If the valid-login test fails with *"Your account or password is incorrect"*, **fix the password in `.env` before running again.**

---

## Running in CI (GitHub Actions)

The workflow in `.github/workflows/playwright.yml` runs the tests on every push and pull request to `main`.

Set up the test account once: in GitHub, go to **Settings → Secrets and variables → Actions** and add:

| Secret | Value |
|---|---|
| `EAGLVU_USERNAME` | Test account email |
| `EAGLVU_PASSWORD` | Test account password |

Without these secrets, the account-dependent tests are skipped in CI. After each run, download the reports from the run's **Artifacts** section: `allure-report` (Allure) and `playwright-report` (Playwright HTML). To view the downloaded Allure report, unzip it and run `npx allure open <folder>`.

---

## Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| Tests are **skipped** | `USERNAME`/`PASSWORD` are missing in `.env`, still contain `your_test_…`, or `USERNAME` isn't a full email (check the `.com`). |
| *"Your account or password is incorrect"* | The password in `.env` is wrong. Check for extra quotes or backslashes. |
| *"Multi-factor authentication was requested"* | The account uses MFA. Use a test account that is excluded from MFA. |
| *"… did not finish loading"* or timeouts | The app or Microsoft is slow or unreachable. Check the site in a browser, then rerun. |

For any failure, look in `test-results/`. It has a screenshot, a video, and an `error-context.md` describing the page. A trace is recorded on the first retry; open it with:

```bash
npx playwright show-trace test-results/<test-folder>/trace.zip
```
