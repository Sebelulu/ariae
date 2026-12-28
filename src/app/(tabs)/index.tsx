import { router } from 'expo-router';
import { Linking } from 'react-native';
import { addDays, showDate } from '../../core/dates';
import { doseRows, nowMinute, unloggedBefore } from '../../core/schedule';
import { askPermission } from '../../platform/reminders';
import { DoseCard } from '../../ui/doses';
import { Btn, Card, Row, Screen, T } from '../../ui/kit';
import { useData, useStore } from '../../ui/store';

export default function Today() {
  const { today, permission, act, refresh } = useStore();
  const data = useData(async (r) => ({
    meds: await r.medicines(), events: await r.doseEvents(addDays(today, -15)), checkIn: (await r.checkIns(today, today))[0] ?? null }), today);
  if (!data) return null;
  const { meds, events, checkIn } = data;
  const byId = new Map(meds.map((m) => [m.id, m]));
  const rows = doseRows(meds, events, today);
  const earlier = unloggedBefore(meds, events, today);
  const asNeeded = meds.filter((m) => m.schedule.kind === 'asNeeded' && (!m.stopDate || m.stopDate >= today));
  return (
    <Screen>
      <T kind="title">I dag, {showDate(today)}</T>
      {permission && permission !== 'granted' ? (
        <Card>
          <T>Påminnelser er av. Ariæ kan ikke si fra om medisiner.</T>
          <Btn kind="main" label={permission === 'ask' ? 'Slå på påminnelser' : 'Åpne innstillinger'}
            onPress={async () => { if (permission === 'ask') { await askPermission(); refresh(); } else await Linking.openSettings(); }} />
        </Card>
      ) : null}
      <Card>
        <T kind="head">Innsjekk</T>
        <T>{checkIn ? 'Dagens innsjekk er lagret.' : 'Ikke gjort ennå. Det tar under ett minutt.'}</T>
        <Btn kind={checkIn ? 'plain' : 'main'} label={checkIn ? 'Se eller endre' : 'Start innsjekk'}
          onPress={() => router.push({ pathname: '/innsjekk', params: { dato: today } })} />
      </Card>
      {earlier.length ? <>
        <T kind="head">Ikke registrert tidligere</T>
        <T kind="small">Ariæ vet ikke om disse ble tatt.</T>
        {earlier.map((d) => <DoseCard key={d.medicineId + d.plannedAt} med={byId.get(d.medicineId)!} dose={d} event={null} withDate />)}
      </> : null}
      <T kind="head">Medisiner i dag</T>
      {rows.length ? rows.map((d) => <DoseCard key={d.medicineId + d.plannedAt} med={byId.get(d.medicineId)!} dose={d} event={d.event} />)
        : <T>Ingen planlagte doser i dag.</T>}
      {asNeeded.length ? <>
        <T kind="head">Ved behov</T>
        <Row>{asNeeded.map((m) => <Btn key={m.id} label={`Logg ${m.name} nå`} onPress={() => void act((r) => r.logDose({
          medicineId: m.id, plannedAt: nowMinute(), status: 'taken', loggedAt: new Date().toISOString(), injectionSite: null, brand: null }))} />)}</Row>
      </> : null}
      <T kind="small">Ariæ gir ingen helsevarsler ennå. At appen er stille, betyr ikke at alt er bra. Kontakt lege hvis du er bekymret.</T>
    </Screen>
  );
}
