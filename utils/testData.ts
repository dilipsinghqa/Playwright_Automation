/**
 * Central place for environment-driven configuration and static test data.
 * Credentials are NEVER hardcoded: they are read from environment variables
 * (loaded from .env by playwright.config.ts).
 */

const DEFAULT_BASE_URL = 'https://eaglvu.saviantconsulting.com/Account/SignOutCallback';

/** Entry URL of the application (the sign-out callback page that links to Login). */
export const BASE_URL = process.env.BASE_URL?.trim() || DEFAULT_BASE_URL;

/** Origin of the application, e.g. https://eaglvu.saviantconsulting.com */
export const APP_ORIGIN = new URL(BASE_URL).origin;

/** Application route that requires authentication (302 -> /Account/Login when signed out). */
export const PROTECTED_PATH = process.env.PROTECTED_PATH?.trim() || '/Dashboard';

/** Host of the Microsoft Entra ID (Azure AD) identity provider the app delegates login to. */
export const IDP_HOST = 'login.microsoftonline.com';

export interface Credentials {
  username: string;
  password: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PLACEHOLDER_PATTERN = /your_test_/i;

/**
 * The configured username, or null when not configured.
 *
 * USERNAME must look like an email address. This guards against the OS-level
 * USERNAME variable (set automatically on Windows and by some macOS/Linux shells)
 * being mistaken for a test account.
 */
export function getUsername(): string | null {
  const username = process.env.USERNAME?.trim() ?? '';
  return EMAIL_PATTERN.test(username) && !PLACEHOLDER_PATTERN.test(username) ? username : null;
}

/** The configured test credentials, or null when they are not configured. */
export function getCredentials(): Credentials | null {
  const username = getUsername();
  const password = process.env.PASSWORD ?? '';
  if (!username || !password || PLACEHOLDER_PATTERN.test(password)) {
    return null;
  }
  return { username, password };
}

export const CREDENTIALS_MISSING_REASON =
  'Valid test credentials are not configured. Set USERNAME (email) and PASSWORD in .env - see .env.example.';

/** Expected Microsoft Entra ID messages (en-US locale is forced in playwright.config.ts). */
export const messages = {
  emptyUsername: /Enter a valid email address, phone number, or Skype name/i,
  unknownUsername: /This username may be incorrect|We couldn't find an account with that username/i,
  emptyPassword: /Please enter your password/i,
  wrongPassword: /Your account or password is incorrect/i,
};
