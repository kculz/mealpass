import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { initialSchema } from '@/src/database/schema';

const SEEDED_ADMIN_EMAIL = 'munyamakudzai095@gmail.com';
const SEEDED_ADMIN_PASSWORD = 'dontknow';
const SEEDED_ADMIN_NAME = 'Admin';

let databasePromise: Promise<SQLiteDatabase> | undefined;

function toIsoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

async function ensureSeededWorkspace(database: SQLiteDatabase) {
  const existingAdmin = await database.getFirstAsync<{ id: number; passwordHash: string }>(
    `SELECT id, password_hash AS passwordHash FROM attendants WHERE email = ?`,
    SEEDED_ADMIN_EMAIL,
  );

  const createdAt = new Date().toISOString();

  await database.withTransactionAsync(async () => {
    if (!existingAdmin) {
      const anyAdmin = await database.getFirstAsync<{ count: number }>(
        `SELECT COUNT(*) AS count FROM attendants WHERE role = 'admin'`,
      );
      if ((anyAdmin?.count ?? 0) === 0) {
        const result = await database.runAsync(
          `INSERT INTO attendants (display_name, email, password_hash, role, status, created_at)
           VALUES (?, ?, ?, 'admin', 'active', ?)`,
          SEEDED_ADMIN_NAME,
          SEEDED_ADMIN_EMAIL,
          SEEDED_ADMIN_PASSWORD,
          createdAt,
        );

        await database.runAsync(
          `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details, created_at)
           VALUES (?, 'INITIAL_ADMIN_SEEDED', 'attendant', ?, ?, ?)`,
          result.lastInsertRowId,
          result.lastInsertRowId,
          JSON.stringify({ email: SEEDED_ADMIN_EMAIL }),
          createdAt,
        );
      }
    } else if (existingAdmin.passwordHash.startsWith('$2')) {
      await database.runAsync(
        `UPDATE attendants SET password_hash = ? WHERE id = ?`,
        SEEDED_ADMIN_PASSWORD,
        existingAdmin.id,
      );
    }

    const existingConference = await database.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) AS count FROM conferences`,
    );
    if ((existingConference?.count ?? 0) === 0) {
      const start = new Date();
      const end = new Date(start);
      end.setDate(end.getDate() + 3);

      const conferenceResult = await database.runAsync(
        `INSERT INTO conferences (name, venue, start_date, end_date, status, created_at)
         VALUES (?, ?, ?, ?, 'active', ?)`,
        'Annual Church Conference',
        'Main Sanctuary',
        toIsoDate(start),
        toIsoDate(end),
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
    }
  });
}

export function getDatabase() {
  if (!databasePromise) {
    databasePromise = openDatabaseAsync('mealpass.db')
      .then(async (database) => {
        await database.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
        const result = await database.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
        const version = result?.user_version ?? 0;

        if (version > 2) {
          throw new Error(`Database version ${version} is newer than this app supports.`);
        }

        if (version === 0) {
          await database.withTransactionAsync(async () => {
            await database.execAsync(initialSchema);
            await database.execAsync('PRAGMA user_version = 2;');
          });
        } else if (version === 1) {
          await database.withTransactionAsync(async () => {
            await database.execAsync(
              "ALTER TABLE meal_packages ADD COLUMN selected_dates TEXT NOT NULL DEFAULT '[]';",
            );
            await database.execAsync('PRAGMA user_version = 2;');
          });
        }

        await database.execAsync(`
          CREATE TABLE IF NOT EXISTS app_settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
          );
          INSERT OR IGNORE INTO app_settings (key, value)
          VALUES ('card_greeting', 'Please enjoy your meal 🍽️');
        `);

        await ensureSeededWorkspace(database);

        return database;
      })
      .catch((error: unknown) => {
        databasePromise = undefined;
        throw error;
      });
  }

  return databasePromise;
}
