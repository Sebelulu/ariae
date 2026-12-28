import { useState } from 'react';
import { sealBackup } from '../../core/backup';
import { parseTimes, showDate, toLocalDate } from '../../core/dates';
import { phoneCrypto } from '../../platform/crypto';
import { shareFile } from '../../platform/files';
import { recoveryCode } from '../../platform/storage';
import { Btn, Card, DeleteBtn, Field, Row, Screen, T } from '../../ui/kit';
import { Restore } from '../../ui/restore';
import { useData, useStore } from '../../ui/store';

export default function Settings() {
  const { act, repo, wipe } = useStore();
  const profile = useData((r) => r.profile());
  const [time, setTime] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  if (!profile) return null;

  const saveTime = () => {
    const t = parseTimes(time ?? '');
    if (t?.length !== 1) return setMessage('Skriv ett klokkeslett, for eksempel 20:00.');
    setMessage(null);
    void act((r) => r.saveProfile({ checkInReminder: t[0] })).then((ok) => ok && setTime(null));
  };
  const backup = async () => {
    setMessage(null);
    try {
      const now = new Date();
      await shareFile(`ariae-${toLocalDate(now)}.ariae`, await sealBackup(await repo.dump(), await recoveryCode(), phoneCrypto));
      await act((r) => r.saveProfile({ lastBackupAt: now.toISOString() }));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Kopien ble ikke laget.');
    }
  };
  return (
    <Screen>
      <T kind="title">Valg</T>
      {message ? <Card><T>{message}</T></Card> : null}
      <Card>
        <T kind="head">Daglig påminnelse om innsjekk</T>
        <T>{profile.checkInReminder ? `Hver dag kl. ${profile.checkInReminder}` : 'Av'}</T>
        <Field label="Nytt klokkeslett" value={time ?? ''} onChange={setTime} placeholder="20:00" keyboardType="numbers-and-punctuation" check="none" />
        <Row>
          <Btn label="Lagre" disabled={!time} onPress={saveTime} />
          {profile.checkInReminder ? <Btn label="Slå av" onPress={() => void act((r) => r.saveProfile({ checkInReminder: null }))} /> : null}
        </Row>
      </Card>
      <Card>
        <T kind="head">Sikkerhetskopi</T>
        <T>Dataene finnes bare på denne telefonen. Mister du den uten en kopi, er historikken borte.</T>
        <T>{profile.lastBackupAt ? `Sist startet: ${showDate(toLocalDate(new Date(profile.lastBackupAt)))}. Sjekk selv at filen ble lagret.` : 'Du har ikke laget noen kopi ennå.'}</T>
        <Btn label={code ? 'Skjul gjenopprettingskoden' : 'Vis gjenopprettingskoden'} onPress={async () => {
          if (code) return setCode(null);
          try { setCode(await recoveryCode()); } catch { setMessage('Koden kunne ikke leses.'); }
        }} />
        {code ? <><T kind="head">{code}</T><T kind="small">Skriv den ned og legg den et annet sted enn kopien. Uten koden kan ingen åpne kopien, heller ikke vi.</T></> : null}
        <Btn kind="main" label="Lag kryptert kopi" onPress={() => void backup()} />
        <Btn label="Hent inn en kopi" onPress={() => setRestoring(!restoring)} />
      </Card>
      {restoring ? <Restore /> : null}
      <Card>
        <T kind="head">Slett alt</T>
        <T>Sletter alle helsedata, påminnelser og gjenopprettingskoden fra telefonen. Gamle kopier kan bare åpnes hvis du har skrevet ned koden.</T>
        <DeleteBtn label="Slett alt" onDelete={() => void wipe().catch(() => setMessage('Alt ble ikke slettet. Prøv igjen.'))} />
      </Card>
    </Screen>
  );
}
