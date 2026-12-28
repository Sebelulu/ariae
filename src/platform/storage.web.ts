/** Browser preview for development. Kept in memory only, gone on reload, for invented data. */
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { newRecoveryCode } from '../core/backup';
import type { Db } from '../data/db';
import { migrate } from '../data/schema';
import { phoneCrypto } from './crypto';

export const isPreview = true;
export class KeyMissingError extends Error {}
let code: string | null = null;
let open: SQLiteDatabase | null = null;

export async function openStorage(): Promise<Db> {
  if (!__DEV__) throw new Error('Ariæ kan bare brukes i appen.');
  const db = await openDatabaseAsync(':memory:');
  const adapter: Db = {
    exec: (sql) => db.execAsync(sql),
    run: async (sql, p = []) => void (await db.runAsync(sql, p)),
    all: (sql, p = []) => db.getAllAsync(sql, p),
  };
  await migrate(adapter);
  open = db;
  return adapter;
}
export async function deleteStorage() {
  await open?.closeAsync();
  open = null;
  code = null;
}
export async function recoveryCode() { return (code ??= newRecoveryCode(phoneCrypto)); }
