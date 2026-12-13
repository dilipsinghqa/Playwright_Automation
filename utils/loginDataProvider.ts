import { getCredentials, getUsername, messages } from './testData';

/**
 * Login data provider.
 *
 * Add, remove or edit entries in `loginTestData` to drive tests/loginDataDriven.spec.ts.
 * Every entry becomes its own test.
 *
 *  - expected: 'home'  -> the test logs in and asserts the authenticated homepage.
 *  - expected: 'error' -> the test asserts the warning/error message matches `errorMessage`.
 *
 * Real passwords must NOT be written here. Use fromEnv('VAR_NAME') and put the value in .env,
 * e.g. for a second account: add USERNAME_2 / PASSWORD_2 to .env and an entry that reads them.
 */

export type LoginExpectation =
  | { expected: 'home' }
  | { expected: 'error'; errorMessage: RegExp };

export type LoginTestCase = {
  /** Shown as the test title. Must be unique. */
  title: string;
  /** undefined means "required value not configured": the test is skipped. */
  username: string | undefined;
  password: string | undefined;
  /**
   * true when the attempt submits a wrong password for a real account. Such tests are never
   * retried, because each attempt counts toward Microsoft Entra ID account lockout.
   */
  countsTowardLockout?: boolean;
} & LoginExpectation;

/** Read a value from the environment (.env). Returns undefined when missing or empty. */
export function fromEnv(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() !== '' && !/your_test_/i.test(value) ? value : undefined;
}

const validAccount = getCredentials();
const validUsername = getUsername() ?? undefined;

export const loginTestData: LoginTestCase[] = [
  // ---------------- Valid credentials -> homepage ----------------
  {
    title: 'valid credentials (primary test account from .env)',
    username: validAccount?.username,
    password: validAccount?.password,
    expected: 'home',
  },
  // Example of an extra valid account (uncomment and set USERNAME_2 / PASSWORD_2 in .env):
  {
    title: 'valid credentials (second test account)',
    username: fromEnv('dilip.dhakar@saviantconsulting.com'),
    password: fromEnv('!jbd)+s81";\"az0'),
    expected: 'home',
  },

  // ---------------- Invalid credentials -> warning/error ----------------
  {
    title: 'empty username and empty password',
    username: '',
    password: '',
    expected: 'error',
    errorMessage: messages.emptyUsername,
  },
  {
    title: 'password only (empty username)',
    username: '',
    password: 'SomePassword123!',
    expected: 'error',
    errorMessage: messages.emptyUsername,
  },
  {
    title: 'malformed username (not an email)',
    username: 'not-an-email',
    password: 'SomePassword123!',
    expected: 'error',
    errorMessage: messages.unknownUsername,
  },
  {
    title: 'non-existent username in the tenant domain',
    username: 'pw.automation.nonexistent.user@saviantconsulting.com',
    password: 'SomePassword123!',
    expected: 'error',
    errorMessage: messages.unknownUsername,
  },
  {
    title: 'valid username with empty password',
    username: validUsername,
    password: '',
    expected: 'error',
    errorMessage: messages.emptyPassword,
  },
  {
    title: 'valid username with wrong password',
    username: validUsername,
    password: 'Invalid-Password-123!',
    expected: 'error',
    errorMessage: messages.wrongPassword,
    countsTowardLockout: true,
  },
];
