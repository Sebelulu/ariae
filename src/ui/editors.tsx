/** Profile sections. The first chat and the profile page use the same ones, so every answer stays editable. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { nowMinute } from '../core/schedule';
import { parseDate, parseTimes, showDate, toLocalDate } from '../core/dates';
import type { Allergy, Condition, Contact, FamilyHistory, Medicine, Profile, Schedule, Symptom } from '../core/types';
import type { Repo } from '../data/repo';
import { newId } from '../platform/crypto';
import { Btn, Card, Choice, DeleteBtn, Field, Row, Score, T } from './kit';
import { useData, useStore } from './store';

export interface EditorProps { onOpen?: (open: boolean) => void }
const text = (v: string) => v.trim() || null;

function ListEditor<I extends { id: string }, D>({ items, add, lines, draftOf, form, save, table, onOpen }: {
  items: I[] | undefined; add: string; lines: (i: I) => (string | null)[]; draftOf: (i: I | null) => D;
  form: (d: D, set: (p: Partial<D>) => void) => ReactNode;
  /** Returns a message when something is missing. */
  save: (d: D, id: string, old: I | null) => string | ((r: Repo) => Promise<unknown>);
  table: Parameters<Repo['remove']>[0];
} & EditorProps) {
  const { act } = useStore();
  const [edit, setEdit] = useState<{ item: I | null; id: string; draft: D } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const open = (item: I | null) => { setProblem(null); setEdit({ item, id: item?.id ?? newId(), draft: draftOf(item) }); };
  useEffect(() => { onOpen?.(!!edit); return () => onOpen?.(false); }, [!!edit]);

  if (edit) {
    return (
      <Card>
        {form(edit.draft, (p) => setEdit((e) => e && { ...e, draft: { ...e.draft, ...p } }))}
        {problem ? <T>{problem}</T> : null}
        <Row>
          <Btn kind="main" label="Lagre" onPress={async () => {
            const r = save(edit.draft, edit.id, edit.item);
            if (typeof r === 'string') return setProblem(r);
            if (await act(r)) setEdit(null);
          }} />
          <Btn label="Avbryt" onPress={() => setEdit(null)} />
        </Row>
      </Card>
    );
  }
  return (
    <View style={{ gap: 10 }}>
      {items?.map((i) => (
        <Card key={i.id}>
          {lines(i).filter(Boolean).map((l, n) => <T key={n} kind={n ? 'small' : 'body'}>{l}</T>)}
          <Row>
            <Btn label="Endre" onPress={() => open(i)} />
            <DeleteBtn onDelete={() => void act((r) => r.remove(table, i.id))} />
          </Row>
        </Card>
      ))}
      <Btn label={add} onPress={() => open(null)} />
    </View>
  );
}

const PLANNED = ['Leddgikt (revmatoid artritt)', 'Bekhterev (aksial spondyloartritt)'];
export function Conditions(p: EditorProps) {
  return (
    <ListEditor<Condition, { name: string; diagnosed: string; status: Condition['status'] }> {...p} table="conditions"
      items={useData((r) => r.conditions())} add="Legg til sykdom"
      lines={(i) => [i.name, i.diagnosed && `Diagnose: ${i.diagnosed}`, i.status && (i.status === 'active' ? 'Aktiv' : 'I remisjon'),
        i.profileVersion ? null : 'Fungerer som dagbok. Ingen sykdomsspesifikke varsler.']}
      draftOf={(i) => ({ name: i?.name ?? '', diagnosed: i?.diagnosed ?? '', status: i?.status ?? null })}
      form={(d, set) => <>
        <Field label="Sykdom" value={d.name} onChange={(name) => set({ name })} />
        <Row>{PLANNED.map((n) => <Btn key={n} label={n} selected={d.name === n} onPress={() => set({ name: n })} />)}</Row>
        <Field label="Når fikk du diagnosen?" value={d.diagnosed} onChange={(diagnosed) => set({ diagnosed })} placeholder="For eksempel 2019" />
        <Choice label="Status nå" value={d.status} onChange={(status) => set({ status })} options={[['active', 'Aktiv'], ['remission', 'I remisjon']]} />
      </>}
      save={(d, id, old) => text(d.name) ? (r) => r.saveCondition({ id, name: d.name.trim(), code: old?.code ?? null,
        diagnosed: text(d.diagnosed), status: d.status, profileVersion: old?.profileVersion ?? null }) : 'Skriv navnet på sykdommen.'} />
  );
}

export const describeSchedule = (s: Schedule) => {
  if (s.kind === 'asNeeded') return 'Ved behov';
  const every = s.everyDays === 1 ? 'Hver dag' : s.everyDays === 7 ? 'Hver uke' : s.everyDays === 14 ? 'Annenhver uke' : `Hver ${s.everyDays}. dag`;
  return `${every} kl. ${s.times.join(', ')}`;
};
type Often = '1' | '7' | '14' | 'other' | 'asNeeded';
interface MedDraft {
  name: string; ingredient: string; dose: string; prescriber: string; often: Often | null; days: string; times: string;
  start: string; stop: string; isInjection: boolean; conditionIds: string[];
}
export function Medicines(p: EditorProps) {
  const conditions = useData((r) => r.conditions()) ?? [];
  const often = (s: Schedule): Often => s.kind === 'asNeeded' ? 'asNeeded' : [1, 7, 14].includes(s.everyDays) ? (String(s.everyDays) as Often) : 'other';
  return (
    <ListEditor<Medicine, MedDraft> {...p} table="medicines" items={useData((r) => r.medicines())} add="Legg til medisin eller kosttilskudd"
      lines={(i) => [i.name, i.dose, describeSchedule(i.schedule), i.stopDate && `Sluttdato: ${showDate(i.stopDate)}`,
        conditions.filter((x) => i.conditionIds.includes(x.id)).map((x) => x.name).join(', '),
        'Ikke sjekket mot andre medisiner. Spør lege eller apotek.']}
      draftOf={(i) => ({
        name: i?.name ?? '', ingredient: i?.ingredient ?? '', dose: i?.dose ?? '', prescriber: i?.prescriber ?? '',
        often: i ? often(i.schedule) : null, days: i?.schedule.kind === 'interval' ? String(i.schedule.everyDays) : '',
        times: i?.schedule.kind === 'interval' ? i.schedule.times.join(', ') : '', start: showDate(i?.startDate ?? toLocalDate(new Date())),
        stop: i?.stopDate ? showDate(i.stopDate) : '', isInjection: i?.isInjection ?? false, conditionIds: i?.conditionIds ?? [],
      })}
      form={(d, set) => <>
        <Field label="Navn" value={d.name} onChange={(name) => set({ name })} hint="Ta med kosttilskudd og reseptfrie medisiner." />
        <Field label="Virkestoff, hvis du vet det" value={d.ingredient} onChange={(ingredient) => set({ ingredient })} />
        <Field label="Dose" value={d.dose} onChange={(dose) => set({ dose })} placeholder="Slik det står på pakningen" />
        <Choice label="Hvor ofte?" value={d.often} onChange={(o) => set({ often: o })}
          options={[['1', 'Hver dag'], ['7', 'Hver uke'], ['14', 'Annenhver uke'], ['other', 'Annet'], ['asNeeded', 'Ved behov']]} />
        {d.often === 'other' ? <Field label="Antall dager mellom hver dose" value={d.days} onChange={(days) => set({ days })} keyboardType="number-pad" /> : null}
        {d.often && d.often !== 'asNeeded' ? <>
          <Field label="Klokkeslett" value={d.times} onChange={(times) => set({ times })} placeholder="08:00, 20:00" keyboardType="numbers-and-punctuation" />
          <Field label={d.often === '1' ? 'Startdato' : 'Dato for en dose (rytmen telles herfra)'} value={d.start} onChange={(start) => set({ start })}
            placeholder="28.12.2026" keyboardType="numbers-and-punctuation" />
        </> : null}
        <Field label="Sluttdato, hvis det er en" value={d.stop} onChange={(stop) => set({ stop })} placeholder="28.12.2026" keyboardType="numbers-and-punctuation" />
        <Choice label="Er det en sprøyte?" value={d.isInjection ? 'yes' : 'no'} onChange={(v) => set({ isInjection: v === 'yes' })} options={[['yes', 'Ja'], ['no', 'Nei']]} />
        <Field label="Hvem skrev den ut?" value={d.prescriber} onChange={(prescriber) => set({ prescriber })} />
        {conditions.length ? <>
          <T kind="small">Hva brukes den mot? Velg én eller flere.</T>
          <Row>{conditions.map((x) => {
            const on = d.conditionIds.includes(x.id);
            return <Btn key={x.id} label={x.name} selected={on}
              onPress={() => set({ conditionIds: on ? d.conditionIds.filter((y) => y !== x.id) : [...d.conditionIds, x.id] })} />;
          })}</Row>
        </> : null}
      </>}
      save={(d, id, old) => {
        if (!text(d.name)) return 'Skriv navnet på medisinen.';
        if (!d.often) return 'Velg hvor ofte den tas.';
        const stopDate = text(d.stop) ? parseDate(d.stop) : null;
        if (text(d.stop) && !stopDate) return 'Sluttdatoen må skrives som 28.12.2026.';
        let schedule: Schedule = { kind: 'asNeeded' };
        let startDate = old?.startDate ?? toLocalDate(new Date());
        if (d.often !== 'asNeeded') {
          const everyDays = Number(d.often === 'other' ? d.days : d.often);
          if (!Number.isInteger(everyDays) || everyDays < 1 || everyDays > 365) return 'Antall dager må være mellom 1 og 365.';
          const times = parseTimes(d.times);
          if (!times) return 'Klokkeslett må skrives som 08:00, 20:00.';
          const start = parseDate(d.start);
          if (!start) return 'Datoen må skrives som 28.12.2026.';
          schedule = { kind: 'interval', everyDays, times };
          startDate = start;
        }
        if (stopDate && stopDate < startDate) return 'Sluttdatoen er før startdatoen.';
        const same = old && old.startDate === startDate && JSON.stringify(old.schedule) === JSON.stringify(schedule);
        return (r) => r.saveMedicine({
          id, name: d.name.trim(), ingredient: text(d.ingredient), dose: text(d.dose), prescriber: text(d.prescriber), isInjection: d.isInjection,
          schedule, startDate, stopDate, scheduleSince: same ? old.scheduleSince : nowMinute(), conditionIds: d.conditionIds });
      }} />
  );
}

export function Allergies(p: EditorProps) {
  return (
    <ListEditor<Allergy, { substance: string; reaction: string }> {...p} table="allergies" items={useData((r) => r.allergies())}
      add="Legg til allergi eller reaksjon" lines={(i) => [i.substance, i.reaction]}
      draftOf={(i) => ({ substance: i?.substance ?? '', reaction: i?.reaction ?? '' })}
      form={(d, set) => <>
        <Field label="Hva reagerte du på?" value={d.substance} onChange={(substance) => set({ substance })} />
        <Field label="Hva skjedde?" value={d.reaction} onChange={(reaction) => set({ reaction })} />
      </>}
      save={(d, id) => text(d.substance) ? (r) => r.saveAllergy({ id, substance: d.substance.trim(), reaction: text(d.reaction) }) : 'Skriv hva du reagerte på.'} />
  );
}

export function Symptoms(p: EditorProps) {
  const profile = useData((r) => r.profile());
  return (
    <View style={{ gap: 10 }}>
      {profile ? <SavedText profile={profile} field="normalDay" label="Hvordan er en vanlig dag?" /> : null}
      {profile ? <SavedText profile={profile} field="badDay" label="Hvordan er en dårlig dag?" /> : null}
      <T>Hvilke symptomer vil du følge hver dag?</T>
      <ListEditor<Symptom, Omit<Symptom, 'id'>> {...p} table="symptoms" items={useData((r) => r.symptoms())} add="Legg til symptom"
        lines={(i) => [i.name, i.normalDay === null ? null : `Vanlig dag: ${i.normalDay} av 10`, i.badDay === null ? null : `Dårlig dag: ${i.badDay} av 10`]}
        draftOf={(i) => ({ name: i?.name ?? '', normalDay: i?.normalDay ?? null, badDay: i?.badDay ?? null })}
        form={(d, set) => <>
          <Field label="Symptom" value={d.name} onChange={(name) => set({ name })} check="full" />
          <Score label="På en vanlig dag (0 = ikke noe, 10 = verst tenkelig)" value={d.normalDay} onChange={(normalDay) => set({ normalDay })} />
          <Score label="På en dårlig dag" value={d.badDay} onChange={(badDay) => set({ badDay })} />
        </>}
        save={(d, id) => text(d.name) ? (r) => r.saveSymptom({ ...d, id, name: d.name.trim() }) : 'Skriv navnet på symptomet.'} />
    </View>
  );
}

function SavedText({ profile, field, label }: { profile: Profile; field: 'normalDay' | 'badDay'; label: string }) {
  const { act } = useStore();
  const [v, setV] = useState(profile[field]);
  const now = useRef({ v, saved: profile[field], act });
  now.current.act = act;
  const [store] = useState(() => () => {
    const n = now.current;
    if (n.v === n.saved) return;
    const { v: value, saved } = n;
    n.saved = value;
    void n.act((r) => r.saveProfile({ [field]: value })).then((ok) => { if (!ok) n.saved = saved; });
  });
  // Saved a moment after typing stops, and at once when the page closes.
  useEffect(() => { const t = setTimeout(store, 600); return () => clearTimeout(t); }, [v]);
  useEffect(() => store, []);
  return <Field label={label} value={v} onChange={(x) => { now.current.v = x; setV(x); }} onBlur={store} multiline check="full" />;
}

const FIVE = (low: string, high: string) => [[1, `1 ${low}`], [2, '2'], [3, '3'], [4, '4'], [5, `5 ${high}`]] as const;
export function MentalHealthEditor(_: EditorProps) {
  const { act } = useStore();
  const m = useData((r) => r.profile())?.mentalHealth;
  if (!m) return null;
  const set = (p: Partial<typeof m>) => void act((r) => r.saveProfile({ mentalHealth: { ...m, ...p } }));
  return (
    <Card>
      <Choice label="Humør" value={m.mood} onChange={(mood) => set({ mood })} options={FIVE('lavt', 'godt')} />
      <Choice label="Søvn" value={m.sleep} onChange={(sleep) => set({ sleep })} options={FIVE('dårlig', 'god')} />
      <Choice label="Stress" value={m.stress} onChange={(stress) => set({ stress })} options={FIVE('lite', 'mye')} />
      <Choice label="Energi" value={m.energy} onChange={(energy) => set({ energy })} options={FIVE('lite', 'mye')} />
    </Card>
  );
}

const RELATIONS = ['Mor', 'Far', 'Søsken', 'Barn', 'Besteforelder', 'Annen slektning'].map((x) => [x, x] as const);
export function Family(p: EditorProps) {
  return (
    <ListEditor<FamilyHistory, { relation: string | null; condition: string }> {...p} table="family_history" items={useData((r) => r.familyHistory())}
      add="Legg til sykdom i familien" lines={(i) => [`${i.relation}: ${i.condition}`]}
      draftOf={(i) => ({ relation: i?.relation ?? null, condition: i?.condition ?? '' })}
      form={(d, set) => <>
        <Choice label="Slektning" value={d.relation} onChange={(relation) => set({ relation })} options={RELATIONS} />
        <Field label="Sykdom" value={d.condition} onChange={(condition) => set({ condition })} check="none" hint="Ikke skriv navn. Dette er helseopplysninger om andre." />
      </>}
      save={(d, id) => !d.relation ? 'Velg slektning.' : !text(d.condition) ? 'Skriv sykdommen.'
        : (r) => r.saveFamilyHistory({ id, relation: d.relation!, condition: d.condition.trim() })} />
  );
}

const ROLES = [['gp', 'Fastlege'], ['specialist', 'Spesialist'], ['other', 'Annen']] as const;
export const roleName = (r: Contact['role']) => ROLES.find(([k]) => k === r)![1];
export function Contacts(p: EditorProps) {
  return (
    <ListEditor<Contact, { role: Contact['role'] | null; name: string; phone: string; watchFor: string }> {...p} table="contacts"
      items={useData((r) => r.contacts())} add="Legg til kontakt" lines={(i) => [`${roleName(i.role)}: ${i.name}`, i.phone, i.watchFor && `Følg med på: ${i.watchFor}`]}
      draftOf={(i) => ({ role: i?.role ?? null, name: i?.name ?? '', phone: i?.phone ?? '', watchFor: i?.watchFor ?? '' })}
      form={(d, set) => <>
        <Choice label="Hvem er det?" value={d.role} onChange={(role) => set({ role })} options={ROLES} />
        <Field label="Navn eller legekontor" value={d.name} onChange={(name) => set({ name })} />
        <Field label="Telefon" value={d.phone} onChange={(phone) => set({ phone })} keyboardType="phone-pad" />
        <Field label="Hva har de bedt deg følge med på?" value={d.watchFor} onChange={(watchFor) => set({ watchFor })} multiline />
      </>}
      save={(d, id) => !d.role ? 'Velg hvem det er.' : !text(d.name) ? 'Skriv et navn.'
        : (r) => r.saveContact({ id, role: d.role!, name: d.name.trim(), phone: text(d.phone), watchFor: text(d.watchFor) })} />
  );
}

export function ConsentEditor(_: EditorProps) {
  const { act } = useStore();
  const consent = useData((r) => r.profile())?.consent;
  if (!consent) return null;
  return (
    <Card>
      <T>Helsedataene lagres kryptert på denne telefonen og sendes ikke ut.</T>
      <Choice label="Vil du lagre vær og luftkvalitet sammen med innsjekken? Da sendes posisjonen din, avrundet til omtrent 1 km."
        value={consent.location ? 'yes' : 'no'} onChange={(v) => void act((r) => r.saveProfile({ consent: { location: v === 'yes' } }))} options={[['yes', 'Ja'], ['no', 'Nei']]} />
      <T kind="small">Vær er ikke bygget ennå. Valget brukes først når det kommer, og ingenting sendes nå.</T>
    </Card>
  );
}

export const SECTIONS = [
  { title: 'Sykdommer', question: 'Hvilke sykdommer har du fått diagnosen på, og når?', Editor: Conditions },
  { title: 'Medisiner', question: 'Hvilke medisiner bruker du? Ta med kosttilskudd og det du kjøper uten resept.', Editor: Medicines },
  { title: 'Allergier', question: 'Har du allergier, eller har du reagert på en medisin før?', Editor: Allergies },
  { title: 'Vanlige symptomer', question: 'Hvordan er en vanlig dag for deg, og hvordan er en dårlig dag?', Editor: Symptoms },
  { title: 'Psykisk helse', question: 'Hvordan har humør, søvn, stress og energi vært de siste to ukene?', Editor: MentalHealthEditor },
  { title: 'Familie', question: 'Er det sykdommer i familien? Skriv bare slektskap og sykdom, aldri navn.', Editor: Family },
  { title: 'Kontakter', question: 'Hvem er fastlegen og spesialisten din, og hva har de bedt deg følge med på?', Editor: Contacts },
  { title: 'Data og samtykke', question: 'Hvilke data vil du slå på?', Editor: ConsentEditor },
] as const;
