/** Local wall-clock dates. Plans are stored as wall time so travel and DST never duplicate a dose. */
export type LocalDate = string; // YYYY-MM-DD
export type LocalMinute = string; // YYYY-MM-DDTHH:mm

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

export const toLocalDate = (d: Date): LocalDate =>
  `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toLocalMinute = (d: Date): LocalMinute =>
  `${toLocalDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function fromLocalMinute(s: LocalMinute): Date {
  const [date, time] = s.split('T');
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, min);
}

const utc = (s: LocalDate) => {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
export const daysBetween = (a: LocalDate, b: LocalDate) => Math.round((utc(b) - utc(a)) / 86_400_000);
export const addDays = (s: LocalDate, n: number): LocalDate =>
  new Date(utc(s) + n * 86_400_000).toISOString().slice(0, 10);

export const isDate = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(utc(s)) && addDays(s, 0) === s;
export const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** Accepts 28.12.2026 or 2026-12-28. Returns null when it is not a real date. */
export function parseDate(input: string): LocalDate | null {
  const s = input.trim();
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s);
  const iso = m ? `${m[3]}-${pad(+m[2])}-${pad(+m[1])}` : s;
  return isDate(iso) ? iso : null;
}

/** Accepts "8", "8:30", "08.30" separated by comma or space. Returns null if any part is invalid. */
export function parseTimes(input: string): string[] | null {
  const parts = input.split(/[,;\s]+/).filter(Boolean);
  if (!parts.length) return null;
  const out = new Set<string>();
  for (const p of parts) {
    const m = /^(\d{1,2})(?:[:.](\d{2}))?$/.exec(p);
    if (!m) return null;
    const t = `${pad(+m[1])}:${m[2] ?? '00'}`;
    if (!isTime(t)) return null;
    out.add(t);
  }
  return [...out].sort();
}

export const showDate = (s: LocalDate) => {
  const [y, m, d] = s.split('-');
  return `${+d}.${+m}.${y}`;
};
