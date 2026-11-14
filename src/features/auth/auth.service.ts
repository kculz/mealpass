import * as SecureStore from 'expo-secure-store';

import { getDatabase } from '@/src/database/connection';
import {
  attendantAccountSchema,
  initialSetupSchema,
  loginSchema,
  type AttendantAccountInput,
  type InitialSetupInput,
  type LoginInput,
} from './auth.schemas';

const SESSION_KEY = 'mealpass.session.account-id';

export type UserRole = 'admin' | 'attendant';

export type AuthUser = {
  id: number;
  displayName: string;
  email: string;
  role: UserRole;
};

export type AttendantAccount = {
  id: number;
  displayName: string;
  email: string;
  status: 'active' | 'inactive';
  createdAt: string;
};

type AuthUserRow = AuthUser & {
  status: 'active' | 'inactive';
  passwordHash?: string;
};

function firstValidationMessage(error: { issues: Array<{ message: string }> }) {
  return error.issues[0]?.message ?? 'Please check the information and try again.';
}

async function getAccountById(id: number) {
  const database = await getDatabase();
  return database.getFirstAsync<AuthUserRow>(
    `SELECT id, display_name AS displayName, email, role, status
     FROM attendants WHERE id = ?`,
    id,
  );
}

export async function hasAdministratorAccount() {
  const database = await getDatabase();
  const result = await database.getFirstAsync<{ account_count: number }>(
    `SELECT COUNT(*) AS account_count FROM attendants WHERE role = 'admin'`,
  );
  return (result?.account_count ?? 0) > 0;
}

export async function loadSessionUser(): Promise<AuthUser | null> {
  const accountId = await SecureStore.getItemAsync(SESSION_KEY);
  if (!accountId) return null;

  const user = await getAccountById(Number(accountId));
  if (user && user.status === 'active') {
    const { status: _status, passwordHash: _passwordHash, ...authUser } = user;
    return authUser;
  }

  await SecureStore.deleteItemAsync(SESSION_KEY);
  return null;
}

export async function createInitialAdministrator(input: InitialSetupInput): Promise<AuthUser> {
  const parsed = initialSetupSchema.safeParse(input);
  if (!parsed.success) throw new Error(firstValidationMessage(parsed.error));

  const values = parsed.data;
  const email = values.email.toLowerCase();
  const passwordHash = values.password;
  const database = await getDatabase();
  const createdAt = new Date().toISOString();
  let accountId = 0;

  await database.withTransactionAsync(async () => {
    const existing = await database.getFirstAsync<{ account_count: number }>(
      `SELECT COUNT(*) AS account_count FROM attendants WHERE role = 'admin'`,
    );
    if ((existing?.account_count ?? 0) > 0) {
      throw new Error('An administrator account already exists. Sign in instead.');
    }

    const result = await database.runAsync(
      `INSERT INTO attendants (display_name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, 'admin', ?)`,
      values.adminName,
      email,
      passwordHash,
      createdAt,
    );
    accountId = result.lastInsertRowId;

    const conferenceResult = await database.runAsync(
      `INSERT INTO conferences (name, venue, start_date, end_date, status, created_at)
       VALUES (?, ?, ?, ?, 'active', ?)`,
      values.churchName,
      values.venue,
      values.startDate,
      values.endDate,
      createdAt,
    );

    for (const [mealType, servingTime] of [
      ['breakfast', '07:00'],
      ['lunch', '12:00'],
      ['dinner', '18:00'],
    ]) {
      await database.runAsync(
        `INSERT INTO conference_meals (conference_id, meal_type, serving_time) VALUES (?, ?, ?)`,
        conferenceResult.lastInsertRowId,
        mealType,
        servingTime,
      );
    }

    await database.runAsync(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details, created_at)
       VALUES (?, 'INITIAL_ADMIN_CREATED', 'attendant', ?, ?, ?)`,
      accountId,
      accountId,
      JSON.stringify({ conferenceId: conferenceResult.lastInsertRowId }),
      createdAt,
    );
  });

  const user = await getAccountById(accountId);
  if (!user || user.status !== 'active') {
    throw new Error('Administrator setup completed, but the account could not be loaded.');
  }
  await SecureStore.setItemAsync(SESSION_KEY, String(user.id));
  const { status: _status, ...authUser } = user;
  return authUser;
}

export async function signIn(input: LoginInput): Promise<AuthUser> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) throw new Error(firstValidationMessage(parsed.error));

  const database = await getDatabase();
  const email = parsed.data.email.toLowerCase();
  const account = await database.getFirstAsync<AuthUserRow>(
    `SELECT id, display_name AS displayName, email, password_hash AS passwordHash, role, status
     FROM attendants WHERE email = ?`,
    email,
  );

  if (
    !account ||
    account.status !== 'active' ||
    !account.passwordHash ||
    parsed.data.password !== account.passwordHash
  ) {
    throw new Error('Email or password is incorrect.');
  }

  await SecureStore.setItemAsync(SESSION_KEY, String(account.id));
  const { status: _status, passwordHash: _passwordHash, ...authUser } = account;
  return authUser;
}

export async function signOut() {
  await SecureStore.deleteItemAsync(SESSION_KEY);
}

export async function requireAdministrator(actorId: number) {
  const user = await getAccountById(actorId);
  if (!user || user.status !== 'active' || user.role !== 'admin') {
    throw new Error('Only an active administrator can perform this action.');
  }
  return user;
}

export async function requireVerificationOperator(actorId: number) {
  const user = await getAccountById(actorId);
  if (!user || user.status !== 'active') {
    throw new Error('Only an active MealPass user can verify meals.');
  }
  return user;
}

export async function listAttendantAccounts(actorId: number): Promise<AttendantAccount[]> {
  await requireAdministrator(actorId);
  const database = await getDatabase();
  return database.getAllAsync<AttendantAccount>(
    `SELECT id, display_name AS displayName, email, status, created_at AS createdAt
     FROM attendants WHERE role = 'attendant'
     ORDER BY status, display_name COLLATE NOCASE`,
  );
}

export async function createAttendantAccount(
  actorId: number,
  input: AttendantAccountInput,
): Promise<number> {
  await requireAdministrator(actorId);
  const parsed = attendantAccountSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Check the attendant account details.');
  }
  const values = parsed.data;
  const email = values.email.toLowerCase();
  const passwordHash = values.password;
  const database = await getDatabase();
  const createdAt = new Date().toISOString();
  let attendantId = 0;

  await database.withTransactionAsync(async () => {
    await requireAdministrator(actorId);
    const existing = await database.getFirstAsync<{ id: number }>(
      'SELECT id FROM attendants WHERE email = ?',
      email,
    );
    if (existing) throw new Error('An account already uses this email address.');

    const result = await database.runAsync(
      `INSERT INTO attendants (display_name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, 'attendant', ?)`,
      values.displayName,
      email,
      passwordHash,
      createdAt,
    );
    attendantId = result.lastInsertRowId;
    await database.runAsync(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details, created_at)
       VALUES (?, 'ATTENDANT_CREATED', 'attendant', ?, ?, ?)`,
      actorId,
      attendantId,
      JSON.stringify({ displayName: values.displayName, email }),
      createdAt,
    );
  });

  return attendantId;
}

export async function changePassword(
  actorId: number,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  if (!currentPassword) throw new Error('Enter your current password.');
  if (newPassword.trim().length < 4) {
    throw new Error('Use a new password with at least 4 characters.');
  }

  const database = await getDatabase();
  const account = await database.getFirstAsync<{
    id: number;
    passwordHash: string;
    status: 'active' | 'inactive';
  }>(
    `SELECT id, password_hash AS passwordHash, status FROM attendants WHERE id = ?`,
    actorId,
  );

  if (!account || account.status !== 'active') {
    throw new Error('Active account not found.');
  }
  if (currentPassword !== account.passwordHash) {
    throw new Error('Current password is incorrect.');
  }

  const nextHash = newPassword;
  const updatedAt = new Date().toISOString();

  await database.withTransactionAsync(async () => {
    await database.runAsync(
      `UPDATE attendants SET password_hash = ? WHERE id = ?`,
      nextHash,
      actorId,
    );
    await database.runAsync(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details, created_at)
       VALUES (?, 'PASSWORD_CHANGED', 'attendant', ?, ?, ?)`,
      actorId,
      actorId,
      JSON.stringify({}),
      updatedAt,
    );
  });
}
