import {
  AuthenticationDetails,
  CognitoUser,
  CognitoUserAttribute,
  CognitoUserPool,
  type CognitoUserSession,
} from 'amazon-cognito-identity-js';
import type { AuthUser } from '../types';
import { SafeError, toSafeError } from './errors';

const ENV_MODE = import.meta.env.VITE_AUTH_MODE ?? 'local';
const POOL_ID = import.meta.env.VITE_COGNITO_USER_POOL_ID ?? '';
const CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID ?? '';

export const IS_COGNITO_ACTIVE =
  ENV_MODE === 'production' && Boolean(POOL_ID) && Boolean(CLIENT_ID);

const LOCAL_USERS_KEY = 'sss_local_users_v1';
const LOCAL_SESSION_KEY = 'sss_local_session_v1';

interface LocalAccountRecord {
  userId: string;
  email: string;
  name: string;
  passHash: string;
  verified: boolean;
}

let userPoolInstance: CognitoUserPool | null = null;
function getUserPool(): CognitoUserPool {
  if (!userPoolInstance) {
    userPoolInstance = new CognitoUserPool({
      UserPoolId: POOL_ID,
      ClientId: CLIENT_ID,
    });
  }
  return userPoolInstance;
}

async function hashLocalPassword(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(`sss_local_salt:${input}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function readLocalAccounts(): LocalAccountRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    return raw ? (JSON.parse(raw) as LocalAccountRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalAccounts(accounts: LocalAccountRecord[]): void {
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(accounts));
}

function toLocalAuthUser(record: LocalAccountRecord): AuthUser {
  return {
    userId: record.userId,
    email: record.email,
    name: record.name,
    mode: 'local',
  };
}

function getCognitoUserFromSession(session: CognitoUserSession): AuthUser {
  const payload = session.getIdToken().decodePayload();
  const email = String(payload.email ?? '');
  return {
    userId: String(payload.sub ?? ''),
    email,
    name: String(payload.name ?? (email ? email.split('@')[0] : 'Guest')),
    mode: 'cognito',
  };
}

export async function getAccessToken(): Promise<string | null> {
  if (!IS_COGNITO_ACTIVE) return null;
  const user = getUserPool().getCurrentUser();
  if (!user) return null;
  return new Promise((resolve) => {
    user.getSession((err: Error | null, session: CognitoUserSession | null) => {
      if (err || !session || !session.isValid()) {
        resolve(null);
        return;
      }
      resolve(session.getIdToken().getJwtToken());
    });
  });
}

export async function restoreSession(): Promise<AuthUser | null> {
  if (IS_COGNITO_ACTIVE) {
    const user = getUserPool().getCurrentUser();
    if (!user) return null;
    return new Promise((resolve) => {
      user.getSession((err: Error | null, session: CognitoUserSession | null) => {
        if (err || !session || !session.isValid()) {
          resolve(null);
          return;
        }
        resolve(getCognitoUserFromSession(session));
      });
    });
  }

  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    if (!parsed?.userId || !parsed?.email) return null;
    return { ...parsed, mode: 'local' };
  } catch {
    return null;
  }
}

export async function signUpAccount(
  name: string,
  email: string,
  password: string,
): Promise<{ needsVerification: boolean; user?: AuthUser }> {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanName = name.trim();

  if (IS_COGNITO_ACTIVE) {
    return new Promise((resolve, reject) => {
      const attrs = [
        new CognitoUserAttribute({ Name: 'email', Value: normalizedEmail }),
        new CognitoUserAttribute({ Name: 'name', Value: cleanName }),
      ];
      getUserPool().signUp(normalizedEmail, password, attrs, [], (err, result) => {
        if (err) {
          reject(toSafeError(err));
          return;
        }
        resolve({ needsVerification: !(result?.userConfirmed ?? false) });
      });
    });
  }

  const accounts = readLocalAccounts();
  if (accounts.some((a) => a.email === normalizedEmail)) {
    throw new SafeError(
      'EMAIL_EXISTS',
      'An account with this email is already registered.',
      { status: 409, fieldErrors: { email: 'Try signing in instead.' } },
    );
  }
  const passHash = await hashLocalPassword(password);
  const record: LocalAccountRecord = {
    userId: `local_${crypto.randomUUID().slice(0, 10)}`,
    email: normalizedEmail,
    name: cleanName,
    passHash,
    verified: true,
  };
  accounts.push(record);
  writeLocalAccounts(accounts);
  const user = toLocalAuthUser(record);
  localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(user));
  return { needsVerification: false, user };
}

export async function verifyEmailCode(email: string, code: string): Promise<void> {
  if (!IS_COGNITO_ACTIVE) return;
  const user = new CognitoUser({ Username: email.trim().toLowerCase(), Pool: getUserPool() });
  return new Promise((resolve, reject) => {
    user.confirmRegistration(code.trim(), true, (err) => {
      if (err) reject(toSafeError(err));
      else resolve();
    });
  });
}

export async function resendVerificationCode(email: string): Promise<void> {
  if (!IS_COGNITO_ACTIVE) return;
  const user = new CognitoUser({ Username: email.trim().toLowerCase(), Pool: getUserPool() });
  return new Promise((resolve, reject) => {
    user.resendConfirmationCode((err) => {
      if (err) reject(toSafeError(err));
      else resolve();
    });
  });
}

export async function signInAccount(email: string, password: string): Promise<AuthUser> {
  const normalizedEmail = email.trim().toLowerCase();

  if (IS_COGNITO_ACTIVE) {
    const user = new CognitoUser({ Username: normalizedEmail, Pool: getUserPool() });
    const details = new AuthenticationDetails({
      Username: normalizedEmail,
      Password: password,
    });
    return new Promise((resolve, reject) => {
      user.authenticateUser(details, {
        onSuccess: (session) => resolve(getCognitoUserFromSession(session)),
        onFailure: (err) => reject(toSafeError(err)),
      });
    });
  }

  const accounts = readLocalAccounts();
  const match = accounts.find((a) => a.email === normalizedEmail);
  if (!match) {
    throw new SafeError(
      'INVALID_CREDENTIALS',
      'That email or password does not match our ledger.',
      { status: 401 },
    );
  }
  const passHash = await hashLocalPassword(password);
  if (match.passHash !== passHash) {
    throw new SafeError(
      'INVALID_CREDENTIALS',
      'That email or password does not match our ledger.',
      { status: 401 },
    );
  }
  const user = toLocalAuthUser(match);
  localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(user));
  return user;
}

export async function requestPasswordReset(email: string): Promise<void> {
  if (!IS_COGNITO_ACTIVE) {
    // Local dev mode does not send real emails.
    return;
  }
  const user = new CognitoUser({ Username: email.trim().toLowerCase(), Pool: getUserPool() });
  return new Promise((resolve, reject) => {
    user.forgotPassword({
      onSuccess: () => resolve(),
      onFailure: (err) => reject(toSafeError(err)),
    });
  });
}

export async function confirmPasswordReset(
  email: string,
  code: string,
  newPassword: string,
): Promise<void> {
  if (!IS_COGNITO_ACTIVE) {
    const accounts = readLocalAccounts();
    const idx = accounts.findIndex((a) => a.email === email.trim().toLowerCase());
    if (idx === -1) {
      throw new SafeError('INVALID_CODE', 'No account matches that email address.', { status: 400 });
    }
    accounts[idx].passHash = await hashLocalPassword(newPassword);
    writeLocalAccounts(accounts);
    return;
  }
  const user = new CognitoUser({ Username: email.trim().toLowerCase(), Pool: getUserPool() });
  return new Promise((resolve, reject) => {
    user.confirmPassword(code.trim(), newPassword, {
      onSuccess: () => resolve(),
      onFailure: (err) => reject(toSafeError(err)),
    });
  });
}

export async function signOutAccount(): Promise<void> {
  if (IS_COGNITO_ACTIVE) {
    getUserPool().getCurrentUser()?.signOut();
    return;
  }
  localStorage.removeItem(LOCAL_SESSION_KEY);
}
