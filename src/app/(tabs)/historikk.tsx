import { router } from 'expo-router';
import { useState } from 'react';
import { addDays, showDate } from '../../core/dates';
import { OVERALL } from '../../ui/overall';
import { Btn, Card, Screen, T } from '../../ui/kit';
import { useData, useStore } from '../../ui/store';

export default function History() {
  const { today } = useStore();
  const [days, setDays] = useState(14);
  const from = addDays(today, 1 - days);
  const data = useData(async (r) => ({ checkIns: await r.checkIns(from, today), symptoms: await r.symptoms() }), from + today);
  if (!data) return null;
  const byDate = new Map(data.checkIns.map((x) => [x.date, x]));
  return (
    <Screen>
      <T kind="title">Historikk</T>
      {Array.from({ length: days }, (_, i) => addDays(today, -i)).map((date) => {
        const x = byDate.get(date);
        const open = () => router.push({ pathname: '/innsjekk', params: { dato: date } });
        return (
          <Card key={date}>
            <T kind="head">{showDate(date)}</T>
            {x ? <>
              <T>{x.overall === null ? 'Dagsform ikke besvart' : OVERALL[x.overall - 1][1]}</T>
              {data.symptoms.filter((s) => s.id in x.scores).map((s) => <T key={s.id} kind="small">{s.name}: {x.scores[s.id]} av 10</T>)}
              {x.newSymptoms.map((n) => (
                <T key={n.id} kind="small">Nytt: {[n.name, n.started, n.severity === null ? null : `${n.severity} av 10`].filter(Boolean).join(', ')}</T>
              ))}
              {x.notes ? <T kind="small">{x.notes}</T> : null}
            </> : <T kind="small">Ingen innsjekk. Dagen er ukjent, ikke god.</T>}
            <Btn label={x ? 'Se eller endre' : 'Fyll inn'} onPress={open} />
          </Card>
        );
      })}
      <Btn label="Vis flere dager" onPress={() => setDays(days + 30)} />
    </Screen>
  );
}
