import * as Auth from 'expo-local-authentication';

/** Face ID, fingerprint or the phone's own code. */
export async function unlock(): Promise<'ok' | 'failed' | 'no-passcode'> {
  if ((await Auth.getEnrolledLevelAsync()) === Auth.SecurityLevel.NONE) return 'no-passcode';
  const r = await Auth.authenticateAsync({ promptMessage: 'Lås opp Ariæ', cancelLabel: 'Avbryt', fallbackLabel: 'Bruk kode' });
  return r.success ? 'ok' : 'failed';
}
