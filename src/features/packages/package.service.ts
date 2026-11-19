import { getDatabase } from '@/src/database/connection';
import { requireAdministrator } from '@/src/features/auth/auth.service';
import type { MealType } from '@/src/features/registrations/registration.schemas';
import { packageSchema, type PackageInput } from './package.schemas';

export type MealPackage = PackageInput & {
  id: number;
};

function firstValidationMessage(error: { issues: Array<{ message: string }> }) {
  return error.issues[0]?.message ?? 'Please check the package details.';
}

function dateRange(startDate: string, endDate: string) {
  const dates: string[] = [];
  const date = new Date(`${startDate}T00:00:00.000Z`);
  const finalDate = new Date(`${endDate}T00:00:00.000Z`);
  while (date <= finalDate) {
    dates.push(date.toISOString().slice(0, 10));
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return dates;
}

export async function listPackages(actorId: number): Promise<MealPackage[]> {
  await requireAdministrator(actorId);
  const database = await getDatabase();
  const conference = await database.getFirstAsync<{ id: number }>(
    "SELECT id FROM conferences WHERE status = 'active'",
  );
  if (!conference) return [];

  const rows = await database.getAllAsync<{
    id: number;
    name: string;
    startDate: string;
    endDate: string;
    selectedDates: string;
    mealTypes: string;
    priceMinorUnits: number;
  }>(
    `SELECT id, name, start_date AS startDate, end_date AS endDate,
            selected_dates AS selectedDates, meal_types AS mealTypes,
            price_minor_units AS priceMinorUnits
     FROM meal_packages WHERE conference_id = ? ORDER BY name COLLATE NOCASE`,
    conference.id,
  );

  return rows.map((row) => {
    const dates: unknown = JSON.parse(row.selectedDates);
    const meals: unknown = JSON.parse(row.mealTypes);
    const selectedDates =
      Array.isArray(dates) && dates.length > 0
        ? dates
        : dateRange(row.startDate, row.endDate);
    const parsed = packageSchema.safeParse({
      name: row.name,
      dates: selectedDates,
      meals,
      priceMinorUnits: row.priceMinorUnits,
    });
    if (!parsed.success) {
      throw new Error(`Saved package "${row.name}" contains invalid data.`);
    }
    return { id: row.id, ...parsed.data };
  });
}

export async function createPackage(actorId: number, input: PackageInput): Promise<number> {
  await requireAdministrator(actorId);
  const parsed = packageSchema.safeParse(input);
  if (!parsed.success) throw new Error(firstValidationMessage(parsed.error));
  const values = parsed.data;
  const database = await getDatabase();
  let packageId = 0;

  await database.withTransactionAsync(async () => {
    await requireAdministrator(actorId);
    const conference = await database.getFirstAsync<{
      id: number;
      start_date: string;
      end_date: string;
    }>("SELECT id, start_date, end_date FROM conferences WHERE status = 'active'");
    if (!conference) throw new Error('Set up an active conference before creating packages.');
    if (
      values.dates.some(
        (date) => date < conference.start_date || date > conference.end_date,
      )
    ) {
      throw new Error('Package dates must be within the active conference dates.');
    }

    const mealRows = await database.getAllAsync<{ meal_type: MealType }>(
      'SELECT meal_type FROM conference_meals WHERE conference_id = ?',
      conference.id,
    );
    const enabledMeals = new Set(mealRows.map((row) => row.meal_type));
    if (values.meals.some((meal) => !enabledMeals.has(meal))) {
      throw new Error('Package meals must be enabled for the active conference.');
    }

    const existing = await database.getFirstAsync<{ id: number }>(
      'SELECT id FROM meal_packages WHERE conference_id = ? AND name = ? COLLATE NOCASE',
      conference.id,
      values.name,
    );
    if (existing) throw new Error('A package with this name already exists for the conference.');

    const sortedDates = [...values.dates].sort();
    const result = await database.runAsync(
      `INSERT INTO meal_packages (
         conference_id, name, start_date, end_date, selected_dates,
         meal_types, price_minor_units, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      conference.id,
      values.name,
      sortedDates[0],
      sortedDates[sortedDates.length - 1],
      JSON.stringify(sortedDates),
      JSON.stringify(values.meals),
      values.priceMinorUnits,
      new Date().toISOString(),
    );
    packageId = result.lastInsertRowId;
  });

  return packageId;
}
