import { getDatabase } from '@/src/database/connection';
import { requireVerificationOperator } from '@/src/features/auth/auth.service';
import { mealTypes, type MealType } from '@/src/features/registrations/registration.schemas';
import { verificationInputSchema, type VerificationInput } from './verification.schemas';

export type RejectionReason =
  | 'CARD_NOT_FOUND'
  | 'REGISTRATION_INACTIVE'
  | 'CONFERENCE_INACTIVE'
  | 'OUTSIDE_CONFERENCE_DATES'
  | 'PAYMENT_INELIGIBLE'
  | 'MEAL_NOT_ENTITLED'
  | 'ALREADY_REDEEMED';

export type VerificationResult =
  | {
      approved: true;
      participantName: string;
      registrationNumber: string;
      meal: MealType;
      mealDate: string;
      redeemedAt: string;
    }
  | {
      approved: false;
      reason: RejectionReason;
      message: string;
    };

export type VerificationOptions = {
  conferenceName: string;
  startDate: string;
  endDate: string;
  meals: Array<{ meal: MealType; servingTime: string }>;
};

export type RegistrationMatch = {
  registrationId: number;
  participantName: string;
  registrationNumber: string;
  packageName: string;
  registrationStatus: 'active' | 'suspended' | 'cancelled';
  cardId: string;
};

export type RecentScan = {
  id: number;
  participantName: string;
  registrationNumber: string;
  meal: MealType;
  mealDate: string;
  redeemedAt: string;
};

const rejectionMessages: Record<RejectionReason, string> = {
  CARD_NOT_FOUND: 'This card is not recognized. Check that the participant has a valid card.',
  REGISTRATION_INACTIVE: 'This registration is suspended or cancelled.',
  CONFERENCE_INACTIVE: 'This card is not for the active conference.',
  OUTSIDE_CONFERENCE_DATES: 'The selected meal date is outside the conference dates.',
  PAYMENT_INELIGIBLE: 'The registration does not meet the conference payment requirement.',
  MEAL_NOT_ENTITLED: 'This participant is not entitled to this meal on the selected date.',
  ALREADY_REDEEMED: 'This meal has already been redeemed for this participant and date.',
};

function reject(reason: RejectionReason): VerificationResult {
  return { approved: false, reason, message: rejectionMessages[reason] };
}

export async function getVerificationOptions(
  actorId: number,
): Promise<VerificationOptions | null> {
  await requireVerificationOperator(actorId);
  const database = await getDatabase();
  const conference = await database.getFirstAsync<{
    conferenceName: string;
    startDate: string;
    endDate: string;
    id: number;
  }>(
    `SELECT id, name AS conferenceName, start_date AS startDate, end_date AS endDate
     FROM conferences WHERE status = 'active'`,
  );
  if (!conference) return null;

  const meals = await database.getAllAsync<{ meal: MealType; servingTime: string }>(
    `SELECT meal_type AS meal, serving_time AS servingTime
     FROM conference_meals
     WHERE conference_id = ?
     ORDER BY CASE meal_type
       WHEN 'breakfast' THEN 1 WHEN 'lunch' THEN 2 WHEN 'dinner' THEN 3 END`,
    conference.id,
  );
  return { ...conference, meals };
}

export async function searchVerificationRegistrations(
  actorId: number,
  search: string,
): Promise<RegistrationMatch[]> {
  await requireVerificationOperator(actorId);
  const query = search.trim();
  if (query.length < 2) return [];
  if (query.length > 100) throw new Error('Search text is too long.');

  const database = await getDatabase();
  const pattern = `%${query}%`;
  return database.getAllAsync<RegistrationMatch>(
    `SELECT r.id AS registrationId, p.full_name AS participantName,
            r.registration_number AS registrationNumber,
            r.package_name_snapshot AS packageName, r.status AS registrationStatus,
            r.card_id AS cardId
     FROM registrations r
     JOIN participants p ON p.id = r.participant_id
     JOIN conferences c ON c.id = r.conference_id
     WHERE c.status = 'active'
       AND (p.full_name LIKE ? COLLATE NOCASE
         OR r.registration_number LIKE ? COLLATE NOCASE)
     ORDER BY p.full_name COLLATE NOCASE, r.id
     LIMIT 20`,
    pattern,
    pattern,
  );
}

export async function verifyMeal(input: VerificationInput): Promise<VerificationResult> {
  const parsed = verificationInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Check the meal verification details.');
  }
  const values = parsed.data;
  await requireVerificationOperator(values.attendantId);
  const database = await getDatabase();
  let result: VerificationResult | undefined;

  await database.withTransactionAsync(async () => {
    await requireVerificationOperator(values.attendantId);
    const registration = await database.getFirstAsync<{
      registrationId: number;
      participantName: string;
      registrationNumber: string;
      registrationStatus: 'active' | 'suspended' | 'cancelled';
      conferenceStatus: 'draft' | 'active' | 'completed';
      conferenceStartDate: string;
      conferenceEndDate: string;
      allowPartialPayment: number;
      paymentStatus: 'pending' | 'partial' | 'paid' | 'waived';
    }>(
      `SELECT r.id AS registrationId, p.full_name AS participantName,
              r.registration_number AS registrationNumber, r.status AS registrationStatus,
              c.status AS conferenceStatus, c.start_date AS conferenceStartDate,
              c.end_date AS conferenceEndDate, c.allow_partial_payment AS allowPartialPayment,
              r.payment_status AS paymentStatus
       FROM registrations r
       JOIN participants p ON p.id = r.participant_id
       JOIN conferences c ON c.id = r.conference_id
       WHERE r.card_id = ?`,
      values.cardId,
    );

    if (!registration) {
      result = reject('CARD_NOT_FOUND');
      return;
    }
    if (registration.registrationStatus !== 'active') {
      result = reject('REGISTRATION_INACTIVE');
      return;
    }
    if (registration.conferenceStatus !== 'active') {
      result = reject('CONFERENCE_INACTIVE');
      return;
    }
    if (
      values.mealDate < registration.conferenceStartDate ||
      values.mealDate > registration.conferenceEndDate
    ) {
      result = reject('OUTSIDE_CONFERENCE_DATES');
      return;
    }

    const paymentEligible =
      registration.paymentStatus === 'waived' ||
      registration.paymentStatus === 'paid' ||
      (registration.allowPartialPayment === 1 && registration.paymentStatus === 'partial');
    if (!paymentEligible) {
      result = reject('PAYMENT_INELIGIBLE');
      return;
    }

    const entitlement = await database.getFirstAsync<{ id: number }>(
      `SELECT id FROM entitlements
       WHERE registration_id = ? AND meal_date = ? AND meal_type = ?`,
      registration.registrationId,
      values.mealDate,
      values.meal,
    );
    if (!entitlement) {
      result = reject('MEAL_NOT_ENTITLED');
      return;
    }

    const redeemedAt = new Date().toISOString();
    const redemption = await database.runAsync(
      `INSERT INTO meal_redemptions (
         registration_id, meal_date, meal_type, attendant_id, redeemed_at
       ) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (registration_id, meal_date, meal_type) DO NOTHING`,
      registration.registrationId,
      values.mealDate,
      values.meal,
      values.attendantId,
      redeemedAt,
    );
    if (redemption.changes === 0) {
      result = reject('ALREADY_REDEEMED');
      return;
    }

    await database.runAsync(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details, created_at)
       VALUES (?, 'MEAL_REDEEMED', 'meal_redemption', ?, ?, ?)`,
      values.attendantId,
      redemption.lastInsertRowId,
      JSON.stringify({
        registrationNumber: registration.registrationNumber,
        meal: values.meal,
        mealDate: values.mealDate,
      }),
      redeemedAt,
    );

    result = {
      approved: true,
      participantName: registration.participantName,
      registrationNumber: registration.registrationNumber,
      meal: values.meal,
      mealDate: values.mealDate,
      redeemedAt,
    };
  });

  if (!result) throw new Error('Meal verification did not produce a result.');
  return result;
}

export async function listRecentScans(actorId: number, limit = 30): Promise<RecentScan[]> {
  await requireVerificationOperator(actorId);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    throw new Error('Choose a valid recent-scan limit.');
  }
  const database = await getDatabase();
  return database.getAllAsync<RecentScan>(
    `SELECT mr.id, p.full_name AS participantName,
            r.registration_number AS registrationNumber, mr.meal_type AS meal,
            mr.meal_date AS mealDate, mr.redeemed_at AS redeemedAt
     FROM meal_redemptions mr
     JOIN registrations r ON r.id = mr.registration_id
     JOIN participants p ON p.id = r.participant_id
     WHERE mr.attendant_id = ?
     ORDER BY mr.redeemed_at DESC, mr.id DESC
     LIMIT ?`,
    actorId,
    limit,
  );
}

export function getCurrentMealDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isMealType(value: string): value is MealType {
  return mealTypes.some((meal) => meal === value);
}
