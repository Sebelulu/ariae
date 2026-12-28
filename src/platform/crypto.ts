import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync, CryptoDigestAlgorithm, digest, getRandomBytes } from 'expo-crypto';
import type { BackupCrypto } from '../core/backup';

export const phoneCrypto: BackupCrypto = {
  random: (n) => getRandomBytes(n),
  sha256: async (data) => new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, data as BufferSource)),
  seal: async (plain, key) => (await aesEncryptAsync(plain, await AESEncryptionKey.import(key))).combined(),
  open: async (sealed, key) =>
    (await aesDecryptAsync(AESSealedData.fromCombined(sealed), await AESEncryptionKey.import(key), { output: 'bytes' })) as Uint8Array,
};
export const toHex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
export const newId = () => toHex(getRandomBytes(16));
