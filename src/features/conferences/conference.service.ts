import { getDatabase } from '@/src/database/connection';
import { requireAdministrator } from '@/src/features/auth/auth.service';
import type { MealType } from '@/src/features/registrations/registration.schemas';
import {
  conferenceSettingsSchema,
  type ConferenceSettingsInput,
} from './conference.schemas';

export type ConferenceSettings = ConferenceSettingsInput & { id: number };

function firstValidationMessage(error: { issues: Array<{ message: string }> }) {
  return error.issues[0]?.message ?? 'Please check the conference settings.';
}

export async function getConferenceSettings(actorId: number): Promise<ConferenceSettings | null> {
  await requireAdministrator(actorId);
  const database = await getDatabase();
  const conference = await database.getFirstAsync<{
    id: number;
    name: string;
    venue: string;
    startDate: string;
    endDate: string;
    allowPartialPayment: number;
  }>(
    `SELECT id, name, venue, start_date AS startDate, end_date AS endDate,
            allow_partial_payment AS allowPartialPayment
     FROM conferences WHERE status = 'active'`,
  );
  if (!conference) return null;

  const mealRows = await database.getAllAsync<{
    mealType: MealType;
    servingTime: string;
  }>(
    `SELECT meal_type AS mealType, serving_time AS servingTime
     FROM conference_meals WHERE conference_id = ? ORDER BY meal_type`,
    conference.id,
  );

  return {
    ...conference,
    allowPartialPayment: conference.allowPartialPayment === 1,
    meals: mealRows,
  };
}

export async function updateConferenceSettings(
  actorId: number,
  input: ConferenceSettingsInput,
): Promise<void> {
  await requireAdministrator(actorId);
  const parsed = conferenceSettingsSchema.safeParse(input);
  if (!parsed.success) throw new Error(firstValidationMessage(parsed.error));
  const values = parsed.data;
  const database = await getDatabase();
  const selectedMeals = new Set(values.meals.map((meal) => meal.mealType));

  await database.withTransactionAsync(async () => {
    await requireAdministrator(actorId);
    const conference = await database.getFirstAsync<{ id: number }>(
      "SELECT id FROM conferences WHERE status = 'active'",
    );
    if (!conference) throw new Error('There is no active conference to update.');

    const outOfRangeEntitlements = await database.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) AS count
       FROM entitlements e
       JOIN registrations r ON r.id = e.registration_id
       WHERE r.conference_id = ?
         AND (e.meal_date < ? OR e.meal_date > ?)`,
      conference.id,
      values.startDate,
      values.endDate,
    );
    if ((outOfRangeEntitlements?.count ?? 0) > 0) {
      throw new Error('Conference dates cannot exclude dates with existing meal entitlements.');
    }

    const packages = await database.getAllAsync<{
      name: string;
      start_date: string;
      end_date: string;
      selected_dates: string;
    }>(
      `SELECT name, start_date, end_date, selected_dates
       FROM meal_packages WHERE conference_id = ?`,
      conference.id,
    );
    for (const mealPackage of packages) {
      const selectedDates: unknown = JSON.parse(mealPackage.selected_dates);
      if (!Array.isArray(selectedDates)) {
        throw new Error(`Saved package "${mealPackage.name}" contains invalid date data.`);
      }
      const packageDates = selectedDates.filter(
        (date): date is string => typeof date === 'string',
      );
      if (packageDates.length !== selectedDates.length) {
        throw new Error(`Saved package "${mealPackage.name}" contains invalid date data.`);
      }
      if (packageDates.length === 0) packageDates.push(mealPackage.start_date, mealPackage.end_date);
      if (
        packageDates.some(
          (date) => date < values.startDate || date > values.endDate,
        )
      ) {
        throw new Error(
          `Conference dates cannot exclude dates in the saved package "${mealPackage.name}".`,
        );
      }
    }

    const existingMeals = await database.getAllAsync<{ meal_type: MealType }>(
      'SELECT meal_type FROM conference_meals WHERE conference_id = ?',
      conference.id,
    );
    for (const { meal_type: mealType } of existingMeals) {
      if (selectedMeals.has(mealType)) continue;
      const entitlement = await database.getFirstAsync<{ count: number }>(
        `SELECT COUNT(*) AS count
         FROM entitlements e
         JOIN registrations r ON r.id = e.registration_id
         WHERE r.conference_id = ? AND e.meal_type = ?`,
        conference.id,
        mealType,
      );
      if ((entitlement?.count ?? 0) > 0) {
        throw new Error(`Cannot disable ${mealType} because registrations already have entitlements.`);
      }
    }

    await database.runAsync(
      `UPDATE conferences
       SET name = ?, venue = ?, start_date = ?, end_date = ?, allow_partial_payment = ?
       WHERE id = ?`,
      values.name,
      values.venue,
      values.startDate,
      values.endDate,
      values.allowPartialPayment ? 1 : 0,
      conference.id,
    );

    for (const mealType of ['breakfast', 'lunch', 'dinner'] as const) {
      const meal = values.meals.find((item) => item.mealType === mealType);
      if (!meal) {
        await database.runAsync(
          'DELETE FROM conference_meals WHERE conference_id = ? AND meal_type = ?',
          conference.id,
          mealType,
        );
        continue;
      }
      await database.runAsync(
        `INSERT INTO conference_meals (conference_id, meal_type, serving_time)
         VALUES (?, ?, ?)
         ON CONFLICT (conference_id, meal_type) DO UPDATE SET serving_time = excluded.serving_time`,
        conference.id,
        mealType,
        meal.servingTime,
      );
    }

    await database.runAsync(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details, created_at)
       VALUES (?, 'CONFERENCE_UPDATED', 'conference', ?, ?, ?)`,
      actorId,
      conference.id,
      JSON.stringify({
        startDate: values.startDate,
        endDate: values.endDate,
        allowPartialPayment: values.allowPartialPayment,
      }),
      new Date().toISOString(),
    );
  });
}

export async function createConference(
  actorId: number,
  input: ConferenceSettingsInput,
): Promise<number> {
  await requireAdministrator(actorId);
  const parsed = conferenceSettingsSchema.safeParse(input);
  if (!parsed.success) throw new Error(firstValidationMessage(parsed.error));
  const values = parsed.data;
  const database = await getDatabase();
  let conferenceId = 0;
  const createdAt = new Date().toISOString();

  await database.withTransactionAsync(async () => {
    await requireAdministrator(actorId);
    const activeConference = await database.getFirstAsync<{ id: number }>(
      "SELECT id FROM conferences WHERE status = 'active'",
    );
    if (activeConference) {
      await database.runAsync(
        "UPDATE conferences SET status = 'completed' WHERE id = ?",
        activeConference.id,
      );
      await database.runAsync(
        `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, created_at)
         VALUES (?, 'CONFERENCE_COMPLETED', 'conference', ?, ?)`,
        actorId,
        activeConference.id,
        createdAt,
      );
    }

    const result = await database.runAsync(
      `INSERT INTO conferences (
         name, venue, start_date, end_date, status, allow_partial_payment, created_at
       ) VALUES (?, ?, ?, ?, 'active', ?, ?)`,
      values.name,
      values.venue,
      values.startDate,
      values.endDate,
      values.allowPartialPayment ? 1 : 0,
      createdAt,
    );
    conferenceId = result.lastInsertRowId;

    for (const meal of values.meals) {
      await database.runAsync(
        `INSERT INTO conference_meals (conference_id, meal_type, serving_time)
         VALUES (?, ?, ?)`,
        conferenceId,
        meal.mealType,
        meal.servingTime,
      );
    }

    await database.runAsync(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details, created_at)
       VALUES (?, 'CONFERENCE_CREATED', 'conference', ?, ?, ?)`,
      actorId,
      conferenceId,
      JSON.stringify({
        name: values.name,
        startDate: values.startDate,
        endDate: values.endDate,
      }),
      createdAt,
    );
  });

  return conferenceId;
}
