import { createHash, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { BackupCrypto } from '../src/core/backup';
import type { Medicine } from '../src/core/types';
import type { Db } from '../src/data/db';
import { Repo } from '../src/data/repo';
import { migrate } from '../src/data/schema';

export async function testRepo() {
  const raw = new DatabaseSync(':memory:');
  const db: Db = {
    exec: async (s) => void raw.exec(s),
    run: async (s, p = []) => void raw.prepare(s).run(...p),
    all: async (s, p = []) => raw.prepare(s).all(...p) as never,
  };
  await migrate(db);
  return { repo: new Repo(db), db };
}

export const nodeCrypto: BackupCrypto = {
  random: (n) => new Uint8Array(randomBytes(n)),
  sha256: async (d) => new Uint8Array(createHash('sha256').update(d).digest()),
  seal: async (p, k) => {
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', k, iv);
    return new Uint8Array(Buffer.concat([iv, c.update(p), c.final(), c.getAuthTag()]));
  },
  open: async (s, k) => {
    const d = createDecipheriv('aes-256-gcm', k, s.slice(0, 12));
    d.setAuthTag(s.slice(-16));
    return new Uint8Array(Buffer.concat([d.update(s.slice(12, -16)), d.final()]));
  },
};

/** Invented data only. */
export const med = (over: Partial<Medicine> = {}): Medicine => ({
  id: 'm1', name: 'Testmedisin', ingredient: null, dose: '1 tablett', prescriber: null, isInjection: false,
  schedule: { kind: 'interval', everyDays: 1, times: ['08:00'] }, startDate: '2026-01-01', stopDate: null,
  scheduleSince: '2026-01-01T00:00', conditionIds: [], ...over,
});
