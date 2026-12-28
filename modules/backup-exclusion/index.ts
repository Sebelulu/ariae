import { requireNativeModule } from 'expo';

export const excludeFromBackup = (path: string): boolean =>
  requireNativeModule<{ exclude(path: string): boolean }>('BackupExclusion').exclude(path);
