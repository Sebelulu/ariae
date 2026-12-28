import { Directory, File } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { defaultDatabaseDirectory, deleteDatabaseAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';
import { excludeFromBackup } from '../../modules/backup-exclusion';
import { newRecoveryCode } from '../core/backup';
import type { Db } from '../data/db';
import { migrate } from '../data/schema';
import { phoneCrypto, toHex } from './crypto';

const DB_NAME = 'ariae.db';
const DB_KEY = 'ariae.db.key';
const RECOVERY = 'ariae.recovery';
/** Readable only while this phone is unlocked, and never moved to another phone. */
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const isPreview = false;
/** The records are here but this phone cannot read them. Never overwritten without asking. */
export class KeyMissingError extends Error {}

let open: SQLiteDatabase | null = null;

const fileUri = (path: string) => (path.startsWith('file:') ? path : `file://${path}`);

export async function openStorage(): Promise<Db> {
  const dir = String(defaultDatabaseDirectory);
  const exists = new File(new Directory(fileUri(dir)), DB_NAME).exists;
  let key = await SecureStore.getItemAsync(DB_KEY, options);
  if (!key) {
    if (exists) throw new KeyMissingError('Nøkkelen til helsedataene finnes ikke på denne telefonen.');
    key = toHex(phoneCrypto.random(32));
    await SecureStore.setItemAsync(DB_KEY, key, options);
  }
  if (!/^[0-9a-f]{64}$/.test(key)) throw new Error('Nøkkelen til helsedataene er skadet.');

  const db = await openDatabaseAsync(DB_NAME);
  try {
    // Without SQLCipher, PRAGMA key is silently ignored and records would be stored in plain text.
    if (!(await db.getFirstAsync('PRAGMA cipher_version')))
      throw new Error('Denne versjonen av appen mangler kryptering. Ariæ åpner ikke uten.');
    await db.execAsync(`PRAGMA key = "x'${key}'"`);
    await db.getFirstAsync('SELECT count(*) FROM sqlite_master'); // Fails here if the key is wrong.
    if (Platform.OS === 'ios' && !excludeFromBackup(dir.replace(/^file:\/\//, '')))
      throw new Error('Kunne ikke holde helsedataene utenfor iCloud-kopien.');
    const adapter: Db = {
      exec: (sql) => db.execAsync(sql),
      run: async (sql, p = []) => void (await db.runAsync(sql, p)),
      all: (sql, p = []) => db.getAllAsync(sql, p),
    };
    await migrate(adapter);
    open = db;
    return adapter;
  } catch (e) {
    await db.closeAsync();
    throw e;
  }
}

export async function deleteStorage(): Promise<void> {
  await open?.closeAsync();
  open = null;
  if (new File(new Directory(fileUri(String(defaultDatabaseDirectory))), DB_NAME).exists) await deleteDatabaseAsync(DB_NAME);
  await SecureStore.deleteItemAsync(DB_KEY, options);
  await SecureStore.deleteItemAsync(RECOVERY, options);
}

/** The same code for every backup from this phone, so there is only one to look after. */
export async function recoveryCode(): Promise<string> {
  const saved = await SecureStore.getItemAsync(RECOVERY, options);
  if (saved) return saved;
  const code = newRecoveryCode(phoneCrypto);
  await SecureStore.setItemAsync(RECOVERY, code, options);
  return code;
}
