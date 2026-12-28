import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { askPermission } from '../platform/reminders';
import { Pausable } from '../ui/danger';
import { SECTIONS } from '../ui/editors';
import { Btn, c, Row, Screen, T } from '../ui/kit';
import { Restore } from '../ui/restore';
import { useData, useStore } from '../ui/store';

const Bubble = ({ children, mine }: { children: string; mine?: boolean }) => (
  <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '88%', backgroundColor: mine ? c.soft : c.card, borderRadius: 10, padding: 12 }}>
    <T>{children}</T>
  </View>
);

/** The first chat: fixed questions, one at a time. Progress is saved, so it can be continued later. */
export default function FirstChat() {
  const { act, repo } = useStore();
  const profile = useData((r) => r.profile());
  const [editing, setEditing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  if (!profile) return null;
  if (profile.onboardingDone) return <Redirect href="/" />;
  const step = profile.onboardingStep;
  const go = (n: number) => void act((r) => r.saveProfile({ onboardingStep: n }));

  if (step === 0) {
    return (
      <Screen>
        <T kind="title">Ariæ</T>
        <Bubble>Hei! Jeg stiller åtte korte spørsmål for å bli kjent med helsen din. Du kan hoppe over alt, og endre eller slette svarene når du vil.</Bubble>
        <Bubble>Svarene lagres kryptert på denne telefonen. Jeg stiller ikke diagnoser, endrer ikke doser og erstatter ikke legen din.</Bubble>
        <Btn kind="main" label="Begynn" onPress={() => go(1)} />
        <Btn label="Hent inn en sikkerhetskopi" onPress={() => setRestoring(!restoring)} />
        {restoring ? <Restore /> : null}
      </Screen>
    );
  }
  if (step > SECTIONS.length) {
    const finish = async () => {
      if ((await repo.medicines()).length || profile.checkInReminder) await askPermission();
      if (await act((r) => r.saveProfile({ onboardingDone: true }))) router.replace('/');
    };
    return (
      <Screen>
        <Bubble>Takk! Nå er profilen klar. Alt kan endres under Profil.</Bubble>
        <Bubble>Til slutt spør telefonen om Ariæ får sende påminnelser. De nevner aldri sykdom eller medisin på låseskjermen.</Bubble>
        <Row>
          <Btn label="Tilbake" onPress={() => go(step - 1)} />
          <Btn kind="main" label="Ferdig" onPress={() => void finish()} />
        </Row>
      </Screen>
    );
  }
  const { question, Editor } = SECTIONS[step - 1];
  return (
    <Pausable>
      <Screen>
        <T kind="small">Spørsmål {step} av {SECTIONS.length}</T>
        {step > 1 ? <Bubble mine>{`${SECTIONS[step - 2].title}: besvart eller hoppet over`}</Bubble> : null}
        <Bubble>{question}</Bubble>
        <Editor key={step} onOpen={setEditing} />
        {editing ? <T kind="small">Lagre eller avbryt før du går videre.</T> : null}
        <Row>
          <Btn label="Tilbake" disabled={editing} onPress={() => go(step - 1)} />
          <Btn kind="main" label="Neste" disabled={editing} onPress={() => go(step + 1)} />
          <Btn label="Hopp over" disabled={editing} onPress={() => go(step + 1)} />
        </Row>
      </Screen>
    </Pausable>
  );
}
