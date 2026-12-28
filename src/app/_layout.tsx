import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Repo } from '../data/repo';
import { unlock } from '../platform/lock';
import { clearReminders } from '../platform/reminders';
import { deleteStorage, isPreview, KeyMissingError, openStorage } from '../platform/storage';
import { DangerProvider } from '../ui/danger';
import { Btn, c, Call, DeleteBtn, T } from '../ui/kit';
import { StoreProvider, useStore } from '../ui/store';

type State = { kind: 'locked'; why?: string } | { kind: 'open' } | { kind: 'broken'; message: string; keyMissing: boolean };

export default function Root() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Gate />
    </SafeAreaProvider>
  );
}

/** Nothing is read from the database before the phone has confirmed who is holding it. */
function Gate() {
  const [state, setState] = useState<State>({ kind: 'locked' });
  const [covered, setCovered] = useState(AppState.currentState === 'inactive');
  const [repo, setRepo] = useState<Repo | null>(null);
  const repoRef = useRef<Repo | null>(null);
  const busy = useRef(false);

  const open = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const r = await unlock();
      if (r !== 'ok') {
        setState({ kind: 'locked', why: r === 'no-passcode' ? 'Ariæ trenger at telefonen har kode, Face ID eller fingeravtrykk. Slå det på i Innstillinger.' : undefined });
        return;
      }
      if (!repoRef.current) {
        repoRef.current = new Repo(await openStorage());
        setRepo(repoRef.current);
      }
      setState({ kind: 'open' });
    } catch (e) {
      setState({ kind: 'broken', message: e instanceof Error ? e.message : 'Ukjent feil.', keyMissing: e instanceof KeyMissingError });
    } finally {
      busy.current = false;
    }
  }, []);

  const wipe = useCallback(async () => {
    await clearReminders();
    repoRef.current = null;
    setRepo(null);
    setState({ kind: 'locked' });
    await deleteStorage();
    await open();
  }, [open]);

  useEffect(() => {
    void open();
    if (isPreview) return;
    let away = false;
    const sub = AppState.addEventListener('change', (s) => {
      setCovered(s !== 'active');
      if (s === 'background') {
        away = true;
        setState((x) => (x.kind === 'open' ? { kind: 'locked' } : x));
      } else if (s === 'active' && away) {
        away = false;
        void open();
      }
    });
    return () => sub.remove();
  }, [open]);

  const hidden = state.kind !== 'open' || covered;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {repo ? (
        // Stays mounted while locked, so a half-written check-in is not lost.
        <View style={{ flex: 1 }} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}>
          <DangerProvider>
            <StoreProvider repo={repo} wipe={wipe}><Pages /></StoreProvider>
          </DangerProvider>
        </View>
      ) : null}
      {hidden ? (
        <SafeAreaView style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, padding: 24, gap: 16, justifyContent: 'center' }]}>
          <T kind="title">Ariæ</T>
          {state.kind === 'locked' ? <>
            {state.why ? <T>{state.why}</T> : null}
            <Btn kind="main" label="Lås opp" onPress={() => void open()} />
          </> : null}
          {state.kind === 'broken' ? <>
            <T>{state.message}</T>
            <Btn kind="main" label="Prøv igjen" onPress={() => void open()} />
            {state.keyMissing ? <>
              <T>Dataene kan ikke leses uten nøkkelen. Har du en sikkerhetskopi, kan du starte på nytt og hente den inn med gjenopprettingskoden.</T>
              <DeleteBtn label="Slett og start på nytt" onDelete={() => void wipe()} />
            </> : null}
          </> : null}
          {state.kind !== 'open' ? <Call number="113" label="akutt fare" /> : null}
        </SafeAreaView>
      ) : null}
    </View>
  );
}

function Pages() {
  const { error, clearError } = useStore();
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      {isPreview ? <View style={{ backgroundColor: c.soft, padding: 6 }}><T kind="small">Forhåndsvisning. Bruk bare oppdiktede data. Alt forsvinner når siden lastes på nytt.</T></View> : null}
      {error ? <View style={{ backgroundColor: c.soft, padding: 12, gap: 8 }} accessibilityLiveRegion="assertive"><T>{error}</T><Btn label="Lukk" onPress={clearError} /></View> : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
    </SafeAreaView>
  );
}
