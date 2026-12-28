import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { addDays, isDate, showDate } from '../core/dates';
import { doseRows } from '../core/schedule';
import type { CheckIn, Medicine, DoseEvent, Symptom } from '../core/types';
import { newId } from '../platform/crypto';
import { Pausable } from '../ui/danger';
import { DoseCard } from '../ui/doses';
import { Btn, Card, Choice, DeleteBtn, Field, Row, Score, Screen, T } from '../ui/kit';
import { OVERALL } from '../ui/overall';
import { useData, useStore } from '../ui/store';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function CheckInPage() {
  const { today } = useStore();
  const { dato } = useLocalSearchParams<{ dato?: string }>();
  const date = typeof dato === 'string' && isDate(dato) && dato <= today ? dato : null;
  const data = useData(async (r) => date ? {
    old: (await r.checkIns(date, date))[0] ?? null, symptoms: await r.symptoms(), meds: await r.medicines(),
    events: await r.doseEvents(addDays(date, -1)) } : null, date ?? '');
  if (!date) return <Redirect href="/" />;
  return data ? <Pausable><Form key={date} date={date} {...data} /></Pausable> : null;
}

function Form({ date, old, symptoms, meds, events }: { date: string; old: CheckIn | null; symptoms: Symptom[]; meds: Medicine[]; events: DoseEvent[] }) {
  const { act, today } = useStore();
  const [d, setD] = useState<CheckIn>(() => old ?? { date, at: '', overall: null, scores: {}, newSymptoms: [], notes: null });
  const set = (p: Partial<CheckIn>) => setD((x) => ({ ...x, ...p }));
  const setNew = (id: string, p: object) => setD((x) => ({ ...x, newSymptoms: x.newSymptoms.map((n) => (n.id === id ? { ...n, ...p } : n)) }));
  const byId = new Map(meds.map((m) => [m.id, m]));
  const save = async () => {
    const clean: CheckIn = { ...d, at: old?.at ?? new Date().toISOString(), notes: d.notes?.trim() || null,
      newSymptoms: d.newSymptoms.filter((n) => n.name.trim()).map((n) => ({ ...n, name: n.name.trim(), started: n.started?.trim() || null })) };
    if (await act((r) => r.saveCheckIn(clean))) leave();
  };
  return (
    <Screen>
      <T kind="title">Innsjekk {showDate(date)}</T>
      <Choice label={date === today ? 'Hvordan har du det i dag?' : 'Hvordan hadde du det?'} value={d.overall} onChange={(overall) => set({ overall })} options={OVERALL} />
      {symptoms.length ? <Card>
        <T kind="small">0 = ikke noe, 10 = verst tenkelig. La stå tomt hvis du ikke vet.</T>
        {symptoms.map((s) => (
          <Score key={s.id} label={s.name} value={d.scores[s.id] ?? null} onChange={(v) => {
            const scores = { ...d.scores };
            if (v === null) delete scores[s.id]; else scores[s.id] = v;
            set({ scores });
          }} />
        ))}
      </Card> : null}
      <T kind="head">Noe nytt?</T>
      {d.newSymptoms.map((n) => (
        <Card key={n.id}>
          <Field label="Hva merker du?" value={n.name} onChange={(name) => setNew(n.id, { name })} check="full" />
          <Field label="Når begynte det?" value={n.started ?? ''} onChange={(started) => setNew(n.id, { started })} placeholder="For eksempel i går kveld" />
          <Score label="Hvor ille er det?" value={n.severity} onChange={(severity) => setNew(n.id, { severity })} />
          <T kind="small">Lagres for seg selv, og knyttes ikke til en sykdom.</T>
          <Row><Btn label="Fjern" onPress={() => set({ newSymptoms: d.newSymptoms.filter((x) => x.id !== n.id) })} /></Row>
        </Card>
      ))}
      <Btn label="Legg til nytt symptom" onPress={() => set({ newSymptoms: [...d.newSymptoms, { id: newId(), name: '', started: null, severity: null }] })} />
      {doseRows(meds, events, date).map((x) => (
        <DoseCard key={x.medicineId + x.plannedAt} med={byId.get(x.medicineId)!} dose={x} event={x.event} />
      ))}
      <Field label="Notat" value={d.notes ?? ''} onChange={(notes) => set({ notes })} multiline check="full" />
      <Row>
        <Btn kind="main" label="Lagre innsjekk" onPress={() => void save()} />
        <Btn label="Avbryt" onPress={leave} />
        {old ? <DeleteBtn onDelete={async () => { if (await act((r) => r.removeCheckIn(date))) leave(); }} /> : null}
      </Row>
    </Screen>
  );
}
