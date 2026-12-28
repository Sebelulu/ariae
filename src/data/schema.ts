import type { Db } from './db';

/** Append only. Never edit a migration that has reached a phone. */
const migrations: string[] = [
  `
  CREATE TABLE profile (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE conditions (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, code TEXT, diagnosed TEXT, status TEXT, profile_version TEXT);
  CREATE TABLE medicines (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, ingredient TEXT, dose TEXT, prescriber TEXT,
    is_injection INTEGER NOT NULL, schedule TEXT NOT NULL, start_date TEXT NOT NULL, stop_date TEXT,
    schedule_since TEXT NOT NULL);
  CREATE TABLE medicine_conditions (
    medicine_id TEXT NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
    condition_id TEXT NOT NULL REFERENCES conditions(id) ON DELETE CASCADE,
    PRIMARY KEY (medicine_id, condition_id));
  CREATE TABLE allergies (id TEXT PRIMARY KEY, substance TEXT NOT NULL, reaction TEXT);
  CREATE TABLE family_history (id TEXT PRIMARY KEY, relation TEXT NOT NULL, condition TEXT NOT NULL);
  CREATE TABLE contacts (id TEXT PRIMARY KEY, role TEXT NOT NULL, name TEXT NOT NULL, phone TEXT, watch_for TEXT);
  CREATE TABLE symptoms (id TEXT PRIMARY KEY, name TEXT NOT NULL, normal_day INTEGER, bad_day INTEGER);
  CREATE TABLE check_ins (date TEXT PRIMARY KEY, at TEXT NOT NULL, overall INTEGER, notes TEXT);
  CREATE TABLE check_in_scores (
    date TEXT NOT NULL REFERENCES check_ins(date) ON DELETE CASCADE,
    symptom_id TEXT NOT NULL REFERENCES symptoms(id) ON DELETE CASCADE,
    score INTEGER NOT NULL, PRIMARY KEY (date, symptom_id));
  CREATE TABLE new_symptoms (
    id TEXT PRIMARY KEY, date TEXT NOT NULL REFERENCES check_ins(date) ON DELETE CASCADE,
    name TEXT NOT NULL, started TEXT, severity INTEGER);
  CREATE TABLE dose_events (
    medicine_id TEXT NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
    planned_at TEXT NOT NULL, status TEXT NOT NULL, logged_at TEXT NOT NULL,
    injection_site TEXT, brand TEXT, PRIMARY KEY (medicine_id, planned_at));
  `,
];

export const SCHEMA_VERSION = migrations.length;

/** Parents before children, so a restore never breaks a reference. */
export const TABLES = {
  profile: ['key', 'value'],
  conditions: ['id', 'name', 'code', 'diagnosed', 'status', 'profile_version'],
  medicines: ['id', 'name', 'ingredient', 'dose', 'prescriber', 'is_injection', 'schedule', 'start_date', 'stop_date', 'schedule_since'],
  medicine_conditions: ['medicine_id', 'condition_id'],
  allergies: ['id', 'substance', 'reaction'],
  family_history: ['id', 'relation', 'condition'],
  contacts: ['id', 'role', 'name', 'phone', 'watch_for'],
  symptoms: ['id', 'name', 'normal_day', 'bad_day'],
  check_ins: ['date', 'at', 'overall', 'notes'],
  check_in_scores: ['date', 'symptom_id', 'score'],
  new_symptoms: ['id', 'date', 'name', 'started', 'severity'],
  dose_events: ['medicine_id', 'planned_at', 'status', 'logged_at', 'injection_site', 'brand'],
} as const;

export async function migrate(db: Db): Promise<void> {
  await db.exec('PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON;');
  const [{ user_version }] = await db.all<{ user_version: number }>('PRAGMA user_version');
  if (user_version > SCHEMA_VERSION) throw new Error('Databasen er laget av en nyere versjon av Ariæ.');
  for (let v = user_version; v < SCHEMA_VERSION; v++) {
    await db.exec('BEGIN');
    try {
      await db.exec(migrations[v]);
      await db.exec(`PRAGMA user_version = ${v + 1}`);
      await db.exec('COMMIT');
    } catch (e) {
      await db.exec('ROLLBACK');
      throw e;
    }
  }
}
