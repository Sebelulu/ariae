import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { toLocalDate } from '../core/dates';
import { planReminders } from '../core/schedule';
import type { Repo } from '../data/repo';
import { getPermission, syncReminders, type Permission } from '../platform/reminders';

interface Store {
  repo: Repo;
  version: number;
  today: string;
  permission: Permission | null;
  error: string | null;
  clearError: () => void;
  /** Saves, refreshes every screen and updates reminders. Returns false, with a visible error, if it failed. */
  act: (fn: (r: Repo) => Promise<unknown>) => Promise<boolean>;
  refresh: () => void;
  /** Deletes everything and starts over. */
  wipe: () => Promise<void>;
}
const Ctx = createContext<Store | null>(null);
export const useStore = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('StoreProvider mangler');
  return v;
};

export function StoreProvider({ repo, wipe, children }: { repo: Repo; wipe: () => Promise<void>; children: ReactNode }) {
  const [version, setVersion] = useState(0);
  const [today, setToday] = useState(() => toLocalDate(new Date()));
  const [permission, setPermission] = useState<Permission | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sync = useCallback(async () => {
    try {
      const p = await getPermission();
      setPermission(p);
      if (p !== 'granted') return;
      const [meds, events, profile] = [await repo.medicines(), await repo.doseEvents(toLocalDate(new Date())), await repo.profile()];
      await syncReminders(planReminders(meds, events, new Date()), profile.onboardingDone ? profile.checkInReminder : null);
    } catch {
      setError('Påminnelsene ble ikke oppdatert. Åpne appen på nytt, og sjekk medisintidene selv så lenge.');
    }
  }, [repo]);

  const refresh = useCallback(() => {
    setToday(toLocalDate(new Date()));
    setVersion((v) => v + 1);
    void sync();
  }, [sync]);

  useEffect(() => {
    void sync();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') refresh(); });
    // The day can change while the app is open.
    const t = setInterval(() => setToday(toLocalDate(new Date())), 30_000);
    return () => { sub.remove(); clearInterval(t); };
  }, [sync, refresh]);

  const act = useCallback<Store['act']>(async (fn) => {
    try {
      await fn(repo);
      setError(null);
      refresh();
      return true;
    } catch (e) {
      setError(`Ikke lagret. ${e instanceof Error ? e.message : ''}`);
      return false;
    }
  }, [repo, refresh]);

  const value = useMemo(() => ({ repo, version, today, permission, error, clearError: () => setError(null), act, refresh, wipe }),
    [repo, version, today, permission, error, act, refresh, wipe]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Reads from the database again whenever something was saved. Undefined until the first read is done. */
export function useData<D>(read: (r: Repo) => Promise<D>, key = ''): D | undefined {
  const { repo, version } = useStore();
  const [data, setData] = useState<D>();
  const fn = useRef(read);
  fn.current = read;
  useEffect(() => {
    let live = true;
    fn.current(repo).then((d) => { if (live) setData(d); }, () => {});
    return () => { live = false; };
  }, [repo, version, key]);
  return data;
}
