import { addDays, daysBetween, fromLocalMinute, toLocalDate, toLocalMinute, type LocalDate, type LocalMinute } from './dates';
import type { DoseEvent, Medicine } from './types';

export interface PlannedDose { medicineId: string; plannedAt: LocalMinute }
export const doseKey = (d: { medicineId: string; plannedAt: string }) => `${d.medicineId}|${d.plannedAt}`;

export function dosesOn(med: Medicine, date: LocalDate): PlannedDose[] {
  const s = med.schedule;
  if (s.kind === 'asNeeded') return [];
  if (date < med.startDate || (med.stopDate !== null && date > med.stopDate)) return [];
  if (daysBetween(med.startDate, date) % s.everyDays !== 0) return [];
  return s.times.map((t) => ({ medicineId: med.id, plannedAt: `${date}T${t}` }));
}

export interface DoseRow extends PlannedDose { event: DoseEvent | null }

/** Today's plan, plus anything already logged today that an edited schedule no longer contains. */
export function doseRows(meds: Medicine[], events: DoseEvent[], date: LocalDate): DoseRow[] {
  const byKey = new Map(events.filter((e) => e.plannedAt.startsWith(date)).map((e) => [doseKey(e), e]));
  const rows: DoseRow[] = meds.flatMap((m) => dosesOn(m, date)).map((d) => {
    const event = byKey.get(doseKey(d)) ?? null;
    byKey.delete(doseKey(d));
    return { ...d, event };
  });
  for (const e of byKey.values()) rows.push({ medicineId: e.medicineId, plannedAt: e.plannedAt, event: e });
  return rows.sort((a, b) => a.plannedAt.localeCompare(b.plannedAt));
}

/** Doses from earlier days nobody has answered. Unknown, not assumed taken or missed. */
export function unloggedBefore(meds: Medicine[], events: DoseEvent[], today: LocalDate, days = 14): PlannedDose[] {
  const logged = new Set(events.map(doseKey));
  const out: PlannedDose[] = [];
  for (let i = days; i >= 1; i--) {
    for (const m of meds) {
      for (const d of dosesOn(m, addDays(today, -i))) {
        if (d.plannedAt >= m.scheduleSince && !logged.has(doseKey(d))) out.push(d);
      }
    }
  }
  return out;
}

export interface Reminder { id: string; at: Date; kind: 'dose' | 'refill' }

/** iOS keeps at most 64 pending notifications. This leaves room for the daily check-in and a margin. */
export const MAX_REMINDERS = 60;
const HORIZON_DAYS = 400;

/**
 * The next dose reminders. Doses at the same minute share one. If the plan continues past
 * what fits, a day before it runs out the user is asked to open the app so it can refill.
 */
export function planReminders(meds: Medicine[], events: DoseEvent[], now: Date, max = MAX_REMINDERS): Reminder[] {
  const logged = new Set(events.map(doseKey));
  const today = toLocalDate(now);
  const slots: LocalMinute[] = [];
  for (let i = 0; i <= HORIZON_DAYS && slots.length <= max; i++) {
    const day = new Set<LocalMinute>();
    for (const m of meds) for (const d of dosesOn(m, addDays(today, i))) if (!logged.has(doseKey(d))) day.add(d.plannedAt);
    for (const s of [...day].sort()) if (fromLocalMinute(s) > now) slots.push(s);
  }
  const make = (s: LocalMinute): Reminder => {
    const at = fromLocalMinute(s);
    // Epoch in the id: after a time zone change the same wall time gets a new reminder.
    return { id: `dose-${at.getTime()}`, at, kind: 'dose' };
  };
  if (slots.length <= max) return dedupe(slots.map(make));
  const kept = dedupe(slots.slice(0, max - 1).map(make));
  const last = kept[kept.length - 1].at;
  const early = new Date(last.getFullYear(), last.getMonth(), last.getDate() - 1, 12, 0);
  const at = early > now ? early : new Date(last.getTime() + 60_000);
  return [...kept, { id: `refill-${at.getTime()}`, at, kind: 'refill' }];
}

/** The hour skipped when summer time starts can map two wall times to one instant. */
const dedupe = (r: Reminder[]) => [...new Map(r.map((x) => [x.id, x])).values()];

export const nowMinute = () => toLocalMinute(new Date());
