import type { LocalDate, LocalMinute } from './dates';

export type Schedule =
  | { kind: 'interval'; everyDays: number; times: string[] }
  | { kind: 'asNeeded' };

export interface Condition {
  id: string;
  name: string;
  /** Disease code, null until the official list is built in. */
  code: string | null;
  diagnosed: string | null;
  status: 'active' | 'remission' | null;
  /** Null means no reviewed profile, so no disease-specific alerts. */
  profileVersion: string | null;
}

export interface Medicine {
  id: string;
  name: string;
  ingredient: string | null;
  dose: string | null;
  prescriber: string | null;
  isInjection: boolean;
  schedule: Schedule;
  /** First dose. Also the anchor that interval schedules count from. */
  startDate: LocalDate;
  stopDate: LocalDate | null;
  /** When the current schedule took effect. Earlier doses are never called unlogged. */
  scheduleSince: LocalMinute;
  conditionIds: string[];
}

export interface Allergy { id: string; substance: string; reaction: string | null }
/** Relation and condition only. There is deliberately no name field. */
export interface FamilyHistory { id: string; relation: string; condition: string }
export interface Contact {
  id: string;
  role: 'gp' | 'specialist' | 'other';
  name: string;
  phone: string | null;
  watchFor: string | null;
}
export interface Symptom { id: string; name: string; normalDay: number | null; badDay: number | null }

export interface NewSymptom { id: string; name: string; started: string | null; severity: number | null }
export interface CheckIn {
  date: LocalDate;
  at: string;
  /** 1 (very bad) to 5 (very good). Null means not answered, never "fine". */
  overall: number | null;
  /** Symptom id to 0-10. A missing key means not answered, never zero. */
  scores: Record<string, number>;
  newSymptoms: NewSymptom[];
  notes: string | null;
}

export type DoseStatus = 'taken' | 'late' | 'skipped';
export interface DoseEvent {
  medicineId: string;
  plannedAt: LocalMinute;
  status: DoseStatus;
  loggedAt: string;
  injectionSite: string | null;
  brand: string | null;
}

export interface MentalHealth { mood: number | null; sleep: number | null; stress: number | null; energy: number | null }
export interface Consent { location: boolean }

export interface Profile {
  normalDay: string;
  badDay: string;
  mentalHealth: MentalHealth;
  consent: Consent;
  onboardingStep: number;
  onboardingDone: boolean;
  checkInReminder: string | null;
  lastBackupAt: string | null;
}

export const emptyProfile: Profile = {
  normalDay: '',
  badDay: '',
  mentalHealth: { mood: null, sleep: null, stress: null, energy: null },
  consent: { location: false },
  onboardingStep: 0,
  onboardingDone: false,
  checkInReminder: '20:00',
  lastBackupAt: null,
};
