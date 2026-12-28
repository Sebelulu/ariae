import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { help, type Danger } from '../core/safety';
import { Btn, c, Call, T } from './kit';

const Ctx = createContext<{ show: (d: Danger) => void; paused: boolean; resume: () => void }>({ show: () => {}, paused: false, resume: () => {} });
export const useDanger = () => useContext(Ctx);

export function DangerProvider({ children }: { children: ReactNode }) {
  const [danger, setDanger] = useState<Danger | null>(null);
  const [paused, setPaused] = useState(false);
  const insets = useSafeAreaInsets();
  const value = useMemo(() => ({
    show: (d: Danger) => { Keyboard.dismiss(); setDanger(d); if (d === 'crisis') setPaused(true); },
    paused, resume: () => setPaused(false),
  }), [paused]);
  return (
    <Ctx.Provider value={value}>
      <View style={{ flex: 1 }} accessibilityElementsHidden={!!danger} importantForAccessibility={danger ? 'no-hide-descendants' : 'auto'}>{children}</View>
      {danger ? (
        <ScrollView style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]} accessibilityViewIsModal
          contentContainerStyle={{ padding: 20, gap: 16, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}>
          <T kind="title">{danger === 'crisis' ? 'Du trenger ikke stå i dette alene' : 'Trenger du hjelp nå?'}</T>
          <T>{danger === 'crisis'
            ? 'Ring 113 hvis det er akutt fare. Du kan også ringe legevakten, eller snakke med noen hos Mental Helse.'
            : 'Ring 113 med en gang ved brystsmerter, pustevansker eller tegn på hjerneslag. Ikke vent på appen.'}</T>
          <Call {...help.emergency} />
          <Call {...help.urgent} />
          <Call {...help.talk} />
          {danger === 'crisis' ? <T kind="small">Ariæ har sluttet å stille spørsmål. Det du skrev, er ikke lagret.</T> : null}
          <Btn label="Lukk" onPress={() => setDanger(null)} />
        </ScrollView>
      ) : null}
    </Ctx.Provider>
  );
}

/** Stands in for the questions after a crisis answer, until the user chooses to go on. */
export function Pausable({ children }: { children: ReactNode }) {
  const { paused, resume, show } = useDanger();
  // The questions stay mounted but hidden, so the other answers in a half-finished check-in are not lost.
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, display: paused ? 'none' : 'flex' }}>{children}</View>
      {paused ? <PauseCard resume={resume} show={show} /> : null}
    </View>
  );
}

function PauseCard({ resume, show }: { resume: () => void; show: (d: Danger) => void }) {
  return (
    <View style={{ flex: 1, padding: 20, gap: 14 }}>
      <T kind="head">Spørsmålene er satt på pause</T>
      <T>Det haster ikke. Du kan fortsette en annen dag.</T>
      <Btn kind="main" label="Vis hvem jeg kan ringe" onPress={() => show('crisis')} />
      <Btn label="Fortsett nå" onPress={resume} />
    </View>
  );
}
