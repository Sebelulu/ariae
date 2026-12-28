import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { c } from '../../ui/kit';
import { useData } from '../../ui/store';

export default function TabsLayout() {
  const profile = useData((r) => r.profile());
  if (!profile) return null;
  if (!profile.onboardingDone) return <Redirect href="/start" />;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: c.text, tabBarInactiveTintColor: c.muted, tabBarIconStyle: { display: 'none' },
      tabBarLabelStyle: { fontSize: 14 }, tabBarLabelPosition: 'below-icon' }}>
      <Tabs.Screen name="index" options={{ title: 'I dag' }} />
      <Tabs.Screen name="historikk" options={{ title: 'Historikk' }} />
      <Tabs.Screen name="profil" options={{ title: 'Profil' }} />
      <Tabs.Screen name="valg" options={{ title: 'Valg' }} />
    </Tabs>
  );
}
