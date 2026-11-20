import * as Crypto from 'expo-crypto';

import { getDatabase } from '@/src/database/connection';
import { requireAdministrator } from '@/src/features/auth/auth.service';
import {
  mealTypes,
  registrationSchema,
  type MealType,
  type RegistrationInput,
} from './registration.schemas';

export type ActiveConference = {
  id: number;
  name: string;
  venue: string;
  startDate: string;
  endDate: string;
  meals: MealType[];
};

export type RegistrationListItem = {
  id: number;
  participantName: string;
  registrationNumber: string;
  packageName: string;
  paymentStatus: 'pending' | 'partial' | 'paid' | 'waived';
  balanceMinorUnits: number;
  createdAt: string;
};

export type ExistingParticipant = {
  id: number;
  fullName: string;
  phone: string | null;
  email: string | null;
  organisation: string | null;
};

export type RegistrationDetail = RegistrationListItem & {
  phone: string | null;
  email: string | null;
  organisation: string | null;
  conferenceName: string;
  conferenceStatus: 'draft' | 'active' | 'completed';
  registrationStatus: 'active' | 'suspended' | 'cancelled';
  priceMinorUnits: number;
  paidMinorUnits: number;
  entitlements: Array<{ date: string; meal: MealType; served: boolean }>;
  payments: Array<{
    id: number;
    amountMinorUnits: number;
    method: string;
    reference: string | null;
    notes: string | null;
    paidAt: string;
  }>;
};

export type RegistrationReceipt = {
  registrationId: number;
  registrationNumber: string;
  entitlementsCreated: number;
};

export type DashboardSummary = {
  participants: number;
  paymentCompletionPercent: number;
  paymentsCollectedMinorUnits: number;
  paymentsOutstandingMinorUnits: number;
  mealsServed: number;
  mealsRemaining: number;
  meals: Record<MealType, { served: number; entitled: number }>;
};

function firstValidationMessage(error: { issues: Array<{ message: string }> }) {
  return error.issues[0]?.message ?? 'Please check the registration details.';
}

function calendarDates(startDate: string, endDate: string) {
  const dates: string[] = [];
  const date = new Date(`${startDate}T00:00:00.000Z`);
  const finalDate = new Date(`${endDate}T00:00:00.000Z`);

  while (date <= finalDate) {
    dates.push(date.toISOString().slice(0, 10));
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return dates;
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isMealType(value: unknown): value is MealType {
  return mealTypes.some((meal) => meal === value);
}

function parsePackageDates(value: string, startDate: string, endDate: string) {
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || !parsed.every(isString)) {
    throw new Error('The selected meal package has invalid date data.');
  }
  return parsed.length > 0 ? parsed : calendarDates(startDate, endDate);
}

function parsePackageMeals(value: string): MealType[] {
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || !parsed.every(isMealType)) {
    throw new Error('The selected meal package has invalid meal data.');
  }
  return parsed;
}

export async function getActiveConference(actorId: number): Promise<ActiveConference | null> {
  await requireAdministrator(actorId);
  const database = await getDatabase();
  const conference = await database.getFirstAsync<Omit<ActiveConference, 'meals'>>(
    `SELECT id, name, venue, start_date AS startDate, end_date AS endDate
     FROM conferences WHERE status = 'active'`,
  );
  if (!conference) return null;

  const rows = await database.getAllAsync<{ meal_type: MealType }>(
    'SELECT meal_type FROM conference_meals WHERE conference_id = ? ORDER BY meal_type',
    conference.id,
  );
  return { ...conference, meals: rows.map((row) => row.meal_type) };
}

export async function listRegistrations(actorId: number): Promise<RegistrationListItem[]> {
  await requireAdministrator(actorId);
  const database = await getDatabase();
  return database.getAllAsync<RegistrationListItem>(
    `SELECT r.id,
            p.full_name AS participantName,
            r.registration_number AS registrationNumber,
            r.package_name_snapshot AS packageName,
            r.payment_status AS paymentStatus,
            MAX(
              r.package_price_minor_units - COALESCE(
                (SELECT SUM(amount_minor_units) FROM payments WHERE registration_id = r.id), 0
              ), 0
            ) AS balanceMinorUnits,
            r.created_at AS createdAt
     FROM registrations r
     JOIN participants p ON p.id = r.participant_id
     JOIN conferences c ON c.id = r.conference_id
     WHERE c.status = 'active'
     ORDER BY r.created_at DESC, r.id DESC`,
  );
}

export async function getRegistrationDetail(
  actorId: number,
  registrationId: number,
): Promise<RegistrationDetail | null> {
  await requireAdministrator(actorId);
  if (!Number.isSafeInteger(registrationId) || registrationId <= 0) {
    throw new Error('Select a valid registration.');
  }
  const database = await getDatabase();
  const registration = await database.getFirstAsync<Omit<RegistrationDetail, 'entitlements' | 'payments'>>(
    `SELECT r.id,
            p.full_name AS participantName,
            p.phone,
            p.email,
            p.organisation,
            c.name AS conferenceName,
            c.status AS conferenceStatus,
            r.status AS registrationStatus,
            r.registration_number AS registrationNumber,
            r.package_name_snapshot AS packageName,
            r.payment_status AS paymentStatus,
            r.package_price_minor_units AS priceMinorUnits,
            COALESCE((SELECT SUM(amount_minor_units) FROM payments WHERE registration_id = r.id), 0)
              AS paidMinorUnits,
            MAX(
              r.package_price_minor_units - COALESCE(
                (SELECT SUM(amount_minor_units) FROM payments WHERE registration_id = r.id), 0
              ), 0
            ) AS balanceMinorUnits,
            r.created_at AS createdAt
     FROM registrations r
     JOIN participants p ON p.id = r.participant_id
     JOIN conferences c ON c.id = r.conference_id
     WHERE r.id = ?`,
    registrationId,
  );
  if (!registration) return null;

  const [entitlements, payments] = await Promise.all([
    database.getAllAsync<{ date: string; meal: MealType; served: number }>(
      `SELECT e.meal_date AS date, e.meal_type AS meal, CASE WHEN mr.id IS NULL THEN 0 ELSE 1 END AS served
       FROM entitlements e
       LEFT JOIN meal_redemptions mr
         ON mr.registration_id = e.registration_id
        AND mr.meal_date = e.meal_date
        AND mr.meal_type = e.meal_type
       WHERE e.registration_id = ?
       ORDER BY e.meal_date, e.meal_type`,
      registrationId,
    ),
    database.getAllAsync<RegistrationDetail['payments'][number]>(
      `SELECT id, amount_minor_units AS amountMinorUnits, method,
              reference, notes, paid_at AS paidAt
       FROM payments WHERE registration_id = ? ORDER BY paid_at DESC, id DESC`,
      registrationId,
    ),
  ]);

  return {
    ...registration,
    entitlements: entitlements.map((entitlement) => ({
      ...entitlement,
      served: entitlement.served === 1,
    })),
    payments,
  };
}

export async function searchExistingParticipants(
  actorId: number,
  search: string,
): Promise<ExistingParticipant[]> {
  await requireAdministrator(actorId);
  const query = search.trim();
  if (query.length < 2) return [];
  const database = await getDatabase();
  const pattern = `%${query}%`;
  return database.getAllAsync<ExistingParticipant>(
    `SELECT id, full_name AS fullName, phone, email, organisation
     FROM participants
     WHERE full_name LIKE ? COLLATE NOCASE
        OR phone LIKE ? COLLATE NOCASE
        OR email LIKE ? COLLATE NOCASE
     ORDER BY id DESC LIMIT 10`,
    pattern,
    pattern,
    pattern,
  );
}

const CARD_NUMBER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

async function generateCardNumber() {
  const bytes = await Crypto.getRandomBytesAsync(8);
  let code = '';
  for (let i = 0; i < bytes.length; i += 1) {
    code += CARD_NUMBER_ALPHABET[bytes[i] % CARD_NUMBER_ALPHABET.length];
  }
  return `MP-${code}`;
}

export async function createParticipantRegistration(
  actorId: number,
  input: RegistrationInput,
): Promise<RegistrationReceipt> {
  await requireAdministrator(actorId);
  const parsed = registrationSchema.safeParse(input);
  if (!parsed.success) throw new Error(firstValidationMessage(parsed.error));

  const values = parsed.data;
  const database = await getDatabase();
  const cardId = Crypto.randomUUID();
  const createdAt = new Date().toISOString();
  let receipt: RegistrationReceipt | undefined;

  await database.withTransactionAsync(async () => {
    await requireAdministrator(actorId);
    const conference = await database.getFirstAsync<{
      id: number;
      start_date: string;
      end_date: string;
    }>(`SELECT id, start_date, end_date FROM conferences WHERE status = 'active'`);
    if (!conference) throw new Error('Set up an active conference before registering participants.');
    const packageRow = await database.getFirstAsync<{
      id: number;
      name: string;
      start_date: string;
      end_date: string;
      selected_dates: string;
      meal_types: string;
      price_minor_units: number;
    }>(
      `SELECT id, name, start_date, end_date, selected_dates, meal_types, price_minor_units
       FROM meal_packages WHERE conference_id = ? AND id = ?`,
      conference.id,
      values.packageId,
    );
    if (!packageRow) throw new Error('The selected meal package is no longer available.');
    const dates = parsePackageDates(
      packageRow.selected_dates,
      packageRow.start_date,
      packageRow.end_date,
    );
    const meals = parsePackageMeals(packageRow.meal_types);
    if (dates.some((date) => date < conference.start_date || date > conference.end_date)) {
      throw new Error('Selected package dates must be within the active conference dates.');
    }

    const enabledMeals = await database.getAllAsync<{ meal_type: MealType }>(
      'SELECT meal_type FROM conference_meals WHERE conference_id = ?',
      conference.id,
    );
    const enabledMealSet = new Set(enabledMeals.map((row) => row.meal_type));
    if (meals.some((meal) => !enabledMealSet.has(meal))) {
      throw new Error('The package includes a meal that is not enabled for this conference.');
    }
    if (values.paidMinorUnits > packageRow.price_minor_units) {
      throw new Error('Initial payment cannot exceed the package price.');
    }

    let participantId = values.participantId;
    if (participantId !== null) {
      const existingParticipant = await database.getFirstAsync<{ id: number }>(
        'SELECT id FROM participants WHERE id = ?',
        participantId,
      );
      if (!existingParticipant) throw new Error('The selected participant could not be found.');
    } else {
      const participant = await database.runAsync(
        `INSERT INTO participants (full_name, phone, email, organisation, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        values.fullName,
        values.phone || null,
        values.email || null,
        values.organisation || null,
        createdAt,
      );
      participantId = participant.lastInsertRowId;
    }

    let registrationNumber = '';
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = await generateCardNumber();
      const existingNumber = await database.getFirstAsync<{ id: number }>(
        'SELECT id FROM registrations WHERE conference_id = ? AND registration_number = ?',
        conference.id,
        candidate,
      );
      if (!existingNumber) {
        registrationNumber = candidate;
        break;
      }
    }
    if (!registrationNumber) {
      throw new Error('Could not generate a unique card number. Please try again.');
    }
    const paymentStatus =
      packageRow.price_minor_units === 0
        ? 'waived'
        : values.paidMinorUnits === 0
          ? 'pending'
          : values.paidMinorUnits === packageRow.price_minor_units
            ? 'paid'
            : 'partial';

    const registration = await database.runAsync(
      `INSERT INTO registrations (
         conference_id, participant_id, package_id, registration_number, card_id,
         payment_status, package_name_snapshot, package_price_minor_units, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      conference.id,
      participantId,
      packageRow.id,
      registrationNumber,
      cardId,
      paymentStatus,
      packageRow.name,
      packageRow.price_minor_units,
      createdAt,
    );

    for (const date of dates) {
      for (const meal of meals) {
        await database.runAsync(
          `INSERT INTO entitlements (registration_id, meal_date, meal_type) VALUES (?, ?, ?)`,
          registration.lastInsertRowId,
          date,
          meal,
        );
      }
    }

    if (values.paidMinorUnits > 0) {
      await database.runAsync(
        `INSERT INTO payments (
           registration_id, amount_minor_units, method, reference, notes, paid_at, created_by
         ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        registration.lastInsertRowId,
        values.paidMinorUnits,
        values.paymentMethod,
        values.paymentReference || null,
        values.paymentNotes || null,
        createdAt,
        actorId,
      );
    }

    await database.runAsync(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details, created_at)
       VALUES (?, 'PARTICIPANT_REGISTERED', 'registration', ?, ?, ?)`,
      actorId,
      registration.lastInsertRowId,
      JSON.stringify({
        participantId,
        registrationNumber,
        packageId: packageRow.id,
        entitlementCount: dates.length * meals.length,
      }),
      createdAt,
    );

    receipt = {
      registrationId: registration.lastInsertRowId,
      registrationNumber,
      entitlementsCreated: dates.length * meals.length,
    };
  });

  if (!receipt) throw new Error('Registration transaction completed without a receipt.');
  return receipt;
}

export async function getDashboardSummary(actorId: number): Promise<DashboardSummary> {
  await requireAdministrator(actorId);
  const database = await getDatabase();
  const conference = await database.getFirstAsync<{ id: number }>(
    `SELECT id FROM conferences WHERE status = 'active'`,
  );

  const emptyMeals: DashboardSummary['meals'] = {
    breakfast: { served: 0, entitled: 0 },
    lunch: { served: 0, entitled: 0 },
    dinner: { served: 0, entitled: 0 },
  };
  if (!conference) {
    return {
      participants: 0,
      paymentCompletionPercent: 0,
      paymentsCollectedMinorUnits: 0,
      paymentsOutstandingMinorUnits: 0,
      mealsServed: 0,
      mealsRemaining: 0,
      meals: emptyMeals,
    };
  }

  const summary = await database.getFirstAsync<{
    participants: number;
    registrations: number;
    paid_registrations: number;
    meals_served: number;
    meals_entitled: number;
  }>(
    `SELECT COUNT(DISTINCT r.participant_id) AS participants,
            COUNT(r.id) AS registrations,
            SUM(CASE WHEN r.payment_status IN ('paid', 'waived') THEN 1 ELSE 0 END) AS paid_registrations,
            (SELECT COUNT(*) FROM meal_redemptions mr
             JOIN registrations rr ON rr.id = mr.registration_id
             WHERE rr.conference_id = ?) AS meals_served,
            (SELECT COUNT(*) FROM entitlements e
             JOIN registrations er ON er.id = e.registration_id
             WHERE er.conference_id = ?) AS meals_entitled
     FROM registrations r WHERE r.conference_id = ?`,
    conference.id,
    conference.id,
    conference.id,
  );

  const mealRows = await database.getAllAsync<{
    mealType: MealType;
    entitled: number;
    served: number;
  }>(
    `SELECT e.meal_type AS mealType, COUNT(*) AS entitled,
            COUNT(mr.id) AS served
     FROM entitlements e
     JOIN registrations r ON r.id = e.registration_id
     LEFT JOIN meal_redemptions mr
       ON mr.registration_id = e.registration_id
      AND mr.meal_date = e.meal_date
      AND mr.meal_type = e.meal_type
     WHERE r.conference_id = ?
     GROUP BY e.meal_type`,
    conference.id,
  );

  for (const row of mealRows) {
    emptyMeals[row.mealType] = { served: row.served, entitled: row.entitled };
  }

  const financialRows = await database.getAllAsync<{
    priceMinorUnits: number;
    paidMinorUnits: number;
  }>(
    `SELECT r.package_price_minor_units AS priceMinorUnits,
            COALESCE(
              (SELECT SUM(amount_minor_units) FROM payments WHERE registration_id = r.id), 0
            ) AS paidMinorUnits
     FROM registrations r WHERE r.conference_id = ?`,
    conference.id,
  );
  const paymentsCollectedMinorUnits = financialRows.reduce(
    (total, row) => total + row.paidMinorUnits,
    0,
  );
  const paymentsOutstandingMinorUnits = financialRows.reduce(
    (total, row) => total + Math.max(row.priceMinorUnits - row.paidMinorUnits, 0),
    0,
  );

  const participants = summary?.participants ?? 0;
  const registrations = summary?.registrations ?? 0;
  const paidRegistrations = summary?.paid_registrations ?? 0;
  const mealsServed = summary?.meals_served ?? 0;
  const mealsEntitled = summary?.meals_entitled ?? 0;

  return {
    participants,
    paymentCompletionPercent:
      registrations === 0 ? 0 : Math.round((paidRegistrations / registrations) * 100),
    paymentsCollectedMinorUnits,
    paymentsOutstandingMinorUnits,
    mealsServed,
    mealsRemaining: Math.max(mealsEntitled - mealsServed, 0),
    meals: emptyMeals,
  };
}
