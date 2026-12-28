import { describe, expect, it } from 'vitest';
import { addDays, parseDate, parseTimes, toLocalMinute } from '../src/core/dates';
import { doseRows, dosesOn, planReminders, unloggedBefore } from '../src/core/schedule';
import type { DoseEvent } from '../src/core/types';
import { med } from './helpers';

const ev = (plannedAt: string, over: Partial<DoseEvent> = {}): DoseEvent => ({
  medicineId: 'm1', plannedAt, status: 'taken', loggedAt: 'x', injectionSite: null, brand: null, ...over });

it('runs in Norwegian time', () => expect(process.env.TZ).toBe('Europe/Oslo'));

describe('input', () => {
  it('parses dates and rejects impossible ones', () => {
    expect(parseDate('3.1.2027')).toBe('2027-01-03');
    expect(parseDate('31.2.2027')).toBeNull();
    expect(parseDate('2027-13-01')).toBeNull();
  });
  it('parses times', () => {
    expect(parseTimes('20, 8.30 08:30')).toEqual(['08:30', '20:00']);
    expect(parseTimes('24:00')).toBeNull();
    expect(parseTimes('')).toBeNull();
  });
});

describe('doses', () => {
  it('repeats every two weeks across summer time', () => {
    const m = med({ schedule: { kind: 'interval', everyDays: 14, times: ['09:00'] }, startDate: '2026-03-16' });
    const days = Array.from({ length: 43 }, (_, i) => addDays('2026-03-16', i)).filter((d) => dosesOn(m, d).length);
    expect(days).toEqual(['2026-03-16', '2026-03-30', '2026-04-13', '2026-04-27']);
  });
  it('respects start, stop and as-needed', () => {
    const m = med({ startDate: '2026-05-02', stopDate: '2026-05-03' });
    expect(['2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04'].map((d) => dosesOn(m, d).length)).toEqual([0, 1, 1, 0]);
    expect(dosesOn(med({ schedule: { kind: 'asNeeded' } }), '2026-05-02')).toEqual([]);
  });
  it('keeps a logged dose visible after the schedule is edited', () => {
    const rows = doseRows([med({ schedule: { kind: 'interval', everyDays: 1, times: ['10:00'] } })], [ev('2026-05-02T08:00')], '2026-05-02');
    expect(rows.map((r) => [r.plannedAt, !!r.event])).toEqual([['2026-05-02T08:00', true], ['2026-05-02T10:00', false]]);
  });
  it('reports unlogged doses only from when the schedule applied', () => {
    const m = med({ scheduleSince: '2026-05-08T12:00' });
    expect(unloggedBefore([m], [ev('2026-05-09T08:00')], '2026-05-11').map((d) => d.plannedAt)).toEqual(['2026-05-10T08:00']);
  });
});

describe('reminders', () => {
  const now = new Date(2026, 4, 1, 7, 0);
  it('stays under the iPhone limit, takes the soonest, and asks for a refill in time', () => {
    const m = med({ schedule: { kind: 'interval', everyDays: 1, times: ['08:00', '12:00', '16:00', '20:00'] } });
    const r = planReminders([m], [], now);
    expect(r).toHaveLength(60);
    expect(toLocalMinute(r[0].at)).toBe('2026-05-01T08:00');
    const refill = r.filter((x) => x.kind === 'refill');
    expect(refill).toHaveLength(1);
    expect(refill[0].at < r.filter((x) => x.kind === 'dose').at(-1)!.at).toBe(true);
  });
  it('merges medicines due at the same minute and skips logged doses', () => {
    const r = planReminders([med({ stopDate: '2026-05-02' }), med({ id: 'm2', stopDate: '2026-05-02' })],
      [ev('2026-05-01T08:00'), ev('2026-05-01T08:00', { medicineId: 'm2' })], now);
    expect(r.map((x) => toLocalMinute(x.at))).toEqual(['2026-05-02T08:00']);
  });
  it('still reminds when only one of two medicines is logged', () => {
    const r = planReminders([med({ stopDate: '2026-05-01' }), med({ id: 'm2', stopDate: '2026-05-01' })], [ev('2026-05-01T08:00')], now);
    expect(r).toHaveLength(1);
  });
  it('keeps wall time over the change to winter time', () => {
    const r = planReminders([med({ stopDate: '2026-10-26' })], [], new Date(2026, 9, 24, 7, 0));
    expect(r.map((x) => toLocalMinute(x.at))).toEqual(['2026-10-24T08:00', '2026-10-25T08:00', '2026-10-26T08:00']);
  });
  it('never puts health data in a reminder', () => {
    const r = planReminders([med({ name: 'Hemmelig' })], [], now);
    expect(JSON.stringify(r)).not.toMatch(/Hemmelig|m1/);
  });
});
