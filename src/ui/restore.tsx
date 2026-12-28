import { useState } from 'react';
import { openBackup } from '../core/backup';
import type { Dump } from '../data/repo';
import { phoneCrypto } from '../platform/crypto';
import { pickFile } from '../platform/files';
import { Btn, Card, DeleteBtn, Field, T } from './kit';
import { useStore } from './store';

export function Restore() {
  const { act } = useStore();
  const [code, setCode] = useState('');
  const [dump, setDump] = useState<Dump | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const choose = async () => {
    setMessage(null);
    setDump(null);
    try {
      const file = await pickFile();
      if (file) setDump(await openBackup(file, code, phoneCrypto));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Kopien kunne ikke leses.');
    }
  };
  return (
    <Card>
      <Field label="Gjenopprettingskode" value={code} onChange={setCode} check="none" autoCapitalize="characters" />
      <Btn label="Velg sikkerhetskopi" disabled={!code.trim()} onPress={() => void choose()} />
      {message ? <T>{message}</T> : null}
      {dump ? <>
        <T>Kopien har {dump.tables.check_ins?.length ?? 0} innsjekker og {dump.tables.medicines?.length ?? 0} medisiner. Den erstatter alt som ligger i appen nå.</T>
        <DeleteBtn label="Erstatt alt med kopien" onDelete={async () => { if (await act((r) => r.restore(dump))) { setDump(null); setMessage('Kopien er hentet inn.'); } }} />
      </> : null}
    </Card>
  );
}
