import { File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

/** Hands an already encrypted file to the share sheet, then removes the temporary copy. */
export async function shareFile(name: string, data: Uint8Array): Promise<void> {
  if (!(await isAvailableAsync())) throw new Error('Deling er ikke tilgjengelig på denne enheten.');
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  await file.write(data);
  try {
    await shareAsync(file.uri, { mimeType: 'application/octet-stream', UTI: 'public.data' });
  } finally {
    if (file.exists) file.delete();
  }
}
export async function pickFile(): Promise<Uint8Array | null> {
  const r = await File.pickFileAsync();
  return r.canceled ? null : r.result.bytes();
}
