import { useState } from 'react';
import { showDate } from '../core/dates';
import type { PlannedDose } from '../core/schedule';
import type { DoseEvent, DoseStatus, Medicine } from '../core/types';
import { Btn, Card, Choice, Field, Row, T } from './kit';
import { useStore } from './store';

const STATUS: Record<DoseStatus, string> = { taken: 'Tatt', late: 'Tatt sent', skipped: 'Hoppet over' };
const SITES = ['Mage venstre', 'Mage høyre', 'Lår venstre', 'Lår høyre'].map((x) => [x, x] as const);

export function DoseCard({ med, dose, event, withDate }: { med: Medicine; dose: PlannedDose; event: DoseEvent | null; withDate?: boolean }) {
  const { act } = useStore();
  const [site, setSite] = useState<string | null>(null);
  const [brand, setBrand] = useState('');
  const [date, time] = dose.plannedAt.split('T');
  const log = (status: DoseStatus) => void act((r) => r.logDose({
    medicineId: med.id, plannedAt: dose.plannedAt, status, loggedAt: new Date().toISOString(),
    injectionSite: status === 'skipped' ? null : site, brand: status === 'skipped' ? null : brand.trim() || null }));
  return (
    <Card>
      <T>{withDate ? `${showDate(date)} ` : ''}{time}  {med.name}</T>
      {med.dose ? <T kind="small">{med.dose}</T> : null}
      {event ? <>
        <T>{[STATUS[event.status], event.injectionSite, event.brand].filter(Boolean).join(', ')}</T>
        {event.status !== 'taken' ? (
          <T kind="small">Usikker på hva du skal gjøre med dosen? Spør {med.prescriber ?? 'den som skrev den ut'} eller apoteket.</T>
        ) : null}
        <Row><Btn label="Angre" onPress={() => void act((r) => r.undoDose(med.id, dose.plannedAt))} /></Row>
      </> : <>
        {med.isInjection ? <>
          <Choice label="Hvor setter du sprøyten?" value={site} onChange={setSite} options={SITES} />
          <Field label="Merke på pakningen" value={brand} onChange={setBrand} check="none" />
        </> : null}
        <Row>
          <Btn kind="main" label="Tatt" onPress={() => log('taken')} />
          <Btn label="Tatt sent" onPress={() => log('late')} />
          <Btn label="Hoppet over" onPress={() => log('skipped')} />
        </Row>
      </>}
    </Card>
  );
}
