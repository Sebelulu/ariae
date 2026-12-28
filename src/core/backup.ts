import type { Dump } from '../data/repo';

export interface BackupCrypto {
  random(n: number): Uint8Array;
  sha256(data: Uint8Array): Promise<Uint8Array>;
  /** AES-256-GCM. The result holds nonce, ciphertext and tag. */
  seal(plain: Uint8Array, key: Uint8Array): Promise<Uint8Array>;
  open(sealed: Uint8Array, key: Uint8Array): Promise<Uint8Array>;
}

const MAGIC = new TextEncoder().encode('ARIAE1\n');
/** No I, L, O or U, so the code survives being written down by hand. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_LENGTH = 32; // 160 random bits: too many to guess, so no slow password hashing is needed.

export function newRecoveryCode(c: BackupCrypto): string {
  const raw = [...c.random(CODE_LENGTH)].map((b) => ALPHABET[b % 32]).join('');
  return raw.match(/.{4}/g)!.join('-');
}

export function normaliseCode(input: string): string | null {
  const s = input.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return s.length === CODE_LENGTH && [...s].every((ch) => ALPHABET.includes(ch)) ? s : null;
}

async function keyFrom(code: string, c: BackupCrypto): Promise<Uint8Array> {
  const s = normaliseCode(code);
  if (!s) throw new Error('Gjenopprettingskoden skal ha 32 tegn. Sjekk at alt er med.');
  return c.sha256(new TextEncoder().encode(`ariae-backup-v1:${s}`));
}

export async function sealBackup(dump: Dump, code: string, c: BackupCrypto): Promise<Uint8Array> {
  const sealed = await c.seal(new TextEncoder().encode(JSON.stringify(dump)), await keyFrom(code, c));
  const out = new Uint8Array(MAGIC.length + sealed.length);
  out.set(MAGIC);
  out.set(sealed, MAGIC.length);
  return out;
}

export async function openBackup(file: Uint8Array, code: string, c: BackupCrypto): Promise<Dump> {
  if (file.length <= MAGIC.length || MAGIC.some((b, i) => file[i] !== b)) throw new Error('Dette er ikke en sikkerhetskopi fra Ariæ.');
  const key = await keyFrom(code, c);
  let plain: Uint8Array;
  try {
    plain = await c.open(file.slice(MAGIC.length), key);
  } catch {
    throw new Error('Koden passer ikke til denne kopien, eller filen er skadet.');
  }
  const d = JSON.parse(new TextDecoder().decode(plain));
  if (typeof d?.schema !== 'number' || typeof d?.tables !== 'object') throw new Error('Kopien har et ukjent format.');
  return d;
}
