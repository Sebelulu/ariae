import { emptyProfile, type Allergy, type CheckIn, type Condition, type Contact, type DoseEvent, type FamilyHistory, type Medicine, type NewSymptom, type Profile, type Symptom } from '../core/types';
import type { Db, Param } from './db';
import { SCHEMA_VERSION, TABLES } from './schema';

type Row = Record<string, Param>;
export interface Dump { schema: number; tables: Record<string, Row[]> }

const TABLE_NAMES = Object.keys(TABLES) as (keyof typeof TABLES)[];

export class Repo {
  private tail: Promise<unknown> = Promise.resolve();
  constructor(private db: Db) {}

  /** One write at a time, all or nothing. There is one connection, so transactions must not overlap. */
  private write<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.tail.then(async () => {
      await this.db.exec('BEGIN IMMEDIATE');
      try {
        const r = await fn();
        await this.db.exec('COMMIT');
        return r;
      } catch (e) {
        await this.db.exec('ROLLBACK');
        throw e;
      }
    });
    this.tail = next.catch(() => {});
    return next;
  }

  /** Waits for writes in progress, so a read never sees half a transaction. */
  private async read<T>(sql: string, params: Param[] = []): Promise<T[]> {
    const next = this.tail.then(() => this.db.all<T>(sql, params));
    this.tail = next.catch(() => {});
    return next;
  }

  private upsert(table: keyof typeof TABLES, row: Row) {
    const cols = Object.keys(row);
    const [pk] = TABLES[table];
    return this.db.run(
      `INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})
       ON CONFLICT(${pk}) DO UPDATE SET ${cols.map((c) => `${c}=excluded.${c}`).join(',')}`,
      cols.map((c) => row[c]),
    );
  }

  async profile(): Promise<Profile> {
    const rows = await this.read<{ key: string; value: string }>('SELECT key, value FROM profile');
    return { ...emptyProfile, ...Object.fromEntries(rows.map((r) => [r.key, JSON.parse(r.value)])) };
  }
  saveProfile(patch: Partial<Profile>) {
    return this.write(async () => {
      for (const [key, value] of Object.entries(patch)) await this.upsert('profile', { key, value: JSON.stringify(value) });
    });
  }

  async conditions(): Promise<Condition[]> {
    return (await this.read<Row>('SELECT * FROM conditions ORDER BY rowid')).map((r) => ({
      id: r.id as string, name: r.name as string, code: r.code as string | null, diagnosed: r.diagnosed as string | null,
      status: r.status as Condition['status'], profileVersion: r.profile_version as string | null,
    }));
  }
  saveCondition(c: Condition) {
    return this.write(() => this.upsert('conditions', {
      id: c.id, name: c.name, code: c.code, diagnosed: c.diagnosed, status: c.status, profile_version: c.profileVersion }));
  }

  async medicines(): Promise<Medicine[]> {
    const rows = await this.read<Row>(`SELECT m.*, (SELECT json_group_array(condition_id) FROM medicine_conditions
      WHERE medicine_id = m.id) AS condition_ids FROM medicines m ORDER BY m.rowid`);
    return rows.map((r) => ({
      id: r.id as string, name: r.name as string, ingredient: r.ingredient as string | null, dose: r.dose as string | null,
      prescriber: r.prescriber as string | null, isInjection: r.is_injection === 1, schedule: JSON.parse(r.schedule as string),
      startDate: r.start_date as string, stopDate: r.stop_date as string | null, scheduleSince: r.schedule_since as string,
      conditionIds: JSON.parse(r.condition_ids as string),
    }));
  }
  saveMedicine(m: Medicine) {
    return this.write(async () => {
      await this.upsert('medicines', {
        id: m.id, name: m.name, ingredient: m.ingredient, dose: m.dose, prescriber: m.prescriber,
        is_injection: m.isInjection ? 1 : 0, schedule: JSON.stringify(m.schedule), start_date: m.startDate,
        stop_date: m.stopDate, schedule_since: m.scheduleSince });
      await this.db.run('DELETE FROM medicine_conditions WHERE medicine_id = ?', [m.id]);
      for (const c of m.conditionIds) await this.db.run('INSERT INTO medicine_conditions VALUES (?, ?)', [m.id, c]);
    });
  }

  allergies() { return this.read<Allergy>('SELECT * FROM allergies ORDER BY rowid'); }
  saveAllergy(a: Allergy) { return this.write(() => this.upsert('allergies', { id: a.id, substance: a.substance, reaction: a.reaction })); }

  familyHistory() { return this.read<FamilyHistory>('SELECT * FROM family_history ORDER BY rowid'); }
  saveFamilyHistory(f: FamilyHistory) {
    return this.write(() => this.upsert('family_history', { id: f.id, relation: f.relation, condition: f.condition }));
  }

  contacts() { return this.read<Contact>('SELECT id, role, name, phone, watch_for AS watchFor FROM contacts ORDER BY rowid'); }
  saveContact(c: Contact) {
    return this.write(() => this.upsert('contacts', { id: c.id, role: c.role, name: c.name, phone: c.phone, watch_for: c.watchFor }));
  }

  symptoms() { return this.read<Symptom>('SELECT id, name, normal_day AS normalDay, bad_day AS badDay FROM symptoms ORDER BY rowid'); }
  saveSymptom(s: Symptom) {
    return this.write(() => this.upsert('symptoms', { id: s.id, name: s.name, normal_day: s.normalDay, bad_day: s.badDay }));
  }

  remove(table: 'conditions' | 'medicines' | 'allergies' | 'family_history' | 'contacts' | 'symptoms', id: string) {
    return this.write(() => this.db.run(`DELETE FROM ${table} WHERE id = ?`, [id]));
  }

  async checkIns(from: string, to: string): Promise<CheckIn[]> {
    const range = [from, to];
    const rows = await this.read<Omit<CheckIn, 'scores' | 'newSymptoms'>>(
      'SELECT date, at, overall, notes FROM check_ins WHERE date BETWEEN ? AND ? ORDER BY date DESC', range);
    const scores = await this.read<{ date: string; symptom_id: string; score: number }>(
      'SELECT * FROM check_in_scores WHERE date BETWEEN ? AND ?', range);
    const fresh = await this.read<NewSymptom & { date: string }>(
      'SELECT id, date, name, started, severity FROM new_symptoms WHERE date BETWEEN ? AND ? ORDER BY rowid', range);
    return rows.map((r) => ({
      ...r,
      scores: Object.fromEntries(scores.filter((s) => s.date === r.date).map((s) => [s.symptom_id, s.score])),
      newSymptoms: fresh.filter((n) => n.date === r.date).map(({ date: _, ...n }) => n),
    }));
  }
  saveCheckIn(c: CheckIn) {
    return this.write(async () => {
      await this.upsert('check_ins', { date: c.date, at: c.at, overall: c.overall, notes: c.notes });
      await this.db.run('DELETE FROM check_in_scores WHERE date = ?', [c.date]);
      await this.db.run('DELETE FROM new_symptoms WHERE date = ?', [c.date]);
      for (const [id, score] of Object.entries(c.scores))
        await this.db.run('INSERT INTO check_in_scores VALUES (?, ?, ?)', [c.date, id, score]);
      for (const n of c.newSymptoms)
        await this.db.run('INSERT INTO new_symptoms VALUES (?, ?, ?, ?, ?)', [n.id, c.date, n.name, n.started, n.severity]);
    });
  }
  removeCheckIn(date: string) { return this.write(() => this.db.run('DELETE FROM check_ins WHERE date = ?', [date])); }

  doseEvents(from: string) {
    return this.read<DoseEvent>(`SELECT medicine_id AS medicineId, planned_at AS plannedAt, status, logged_at AS loggedAt,
      injection_site AS injectionSite, brand FROM dose_events WHERE planned_at >= ? ORDER BY planned_at`, [from]);
  }
  logDose(e: DoseEvent) {
    return this.write(() => this.db.run('INSERT OR REPLACE INTO dose_events VALUES (?, ?, ?, ?, ?, ?)',
      [e.medicineId, e.plannedAt, e.status, e.loggedAt, e.injectionSite, e.brand]));
  }
  undoDose(medicineId: string, plannedAt: string) {
    return this.write(() => this.db.run('DELETE FROM dose_events WHERE medicine_id = ? AND planned_at = ?', [medicineId, plannedAt]));
  }

  dump(): Promise<Dump> {
    return this.write(async () => {
      const tables: Dump['tables'] = {};
      for (const t of TABLE_NAMES) tables[t] = await this.db.all<Row>(`SELECT ${TABLES[t].join(',')} FROM ${t} ORDER BY rowid`);
      return { schema: SCHEMA_VERSION, tables };
    });
  }

  /** Replaces everything. If any row is bad, nothing changes. */
  restore(dump: Dump) {
    if (dump.schema > SCHEMA_VERSION) throw new Error('Kopien er laget av en nyere versjon av Ariæ. Oppdater appen først.');
    return this.write(async () => {
      for (const t of [...TABLE_NAMES].reverse()) await this.db.run(`DELETE FROM ${t}`);
      for (const t of TABLE_NAMES) {
        for (const row of dump.tables[t] ?? []) {
          // Column names come from our own list, never from the file.
          const cols = TABLES[t].filter((c) => c in row);
          await this.db.run(`INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`,
            cols.map((c) => (row as Row)[c]));
        }
      }
    });
  }
}
