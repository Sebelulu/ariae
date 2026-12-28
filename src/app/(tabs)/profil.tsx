import { View } from 'react-native';
import { Pausable } from '../../ui/danger';
import { SECTIONS } from '../../ui/editors';
import { Call, Screen, T } from '../../ui/kit';
import { useData } from '../../ui/store';

export default function ProfilePage() {
  const contacts = useData((r) => r.contacts()) ?? [];
  return (
    <Pausable>
      <Screen>
        <T kind="title">Profil</T>
        {contacts.filter((x) => x.phone).map((x) => <Call key={x.id} number={x.phone!} label={x.name} />)}
        {SECTIONS.map(({ title, Editor }) => (
          <View key={title} style={{ gap: 10 }}>
            <T kind="head">{title}</T>
            <Editor />
          </View>
        ))}
      </Screen>
    </Pausable>
  );
}
