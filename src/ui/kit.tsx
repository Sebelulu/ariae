/** Greybox parts. Plain on purpose: the real design comes in phase 5. */
import { useEffect, useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { checkText, type Danger } from '../core/safety';
import { useDanger } from './danger';

export const c = { bg: '#f2f2f2', card: '#ffffff', line: '#8a8a8a', soft: '#d9d9d9', text: '#1a1a1a', muted: '#555555', dark: '#333333' };

export function T({ children, kind = 'body' }: { children: ReactNode; kind?: 'title' | 'head' | 'body' | 'small' }) {
  return <Text style={s[kind]} accessibilityRole={kind === 'title' || kind === 'head' ? 'header' : undefined}>{children}</Text>;
}

export function Btn({ label, onPress, kind = 'plain', disabled, selected }: {
  label: string; onPress: () => void; kind?: 'main' | 'plain' | 'link'; disabled?: boolean; selected?: boolean;
}) {
  const filled = kind === 'main' || selected;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled, selected }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.btn, kind === 'link' && s.link, filled && s.filled, (pressed || disabled) && { opacity: 0.45 }]}>
      <Text style={[s.btnText, filled && { color: '#fff' }, kind === 'link' && { textDecorationLine: 'underline' }]}>{label}</Text>
    </Pressable>
  );
}

/** Deleting takes two taps. The question goes away by itself. */
export function DeleteBtn({ label = 'Slett', onDelete }: { label?: string; onDelete: () => void }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 5000);
    return () => clearTimeout(t);
  }, [sure]);
  return <Btn label={sure ? 'Trykk igjen for å slette' : label} selected={sure} onPress={() => (sure ? onDelete() : setSure(true))} />;
}

export const Card = ({ children }: { children: ReactNode }) => <View style={s.card}>{children}</View>;
export const Row = ({ children }: { children: ReactNode }) => <View style={s.row}>{children}</View>;

export function Screen({ children }: { children: ReactNode }) {
  const { show } = useDanger();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      {children}
      <Btn kind="link" label="Trenger du hjelp nå?" onPress={() => show('emergency')} />
    </ScrollView>
  );
}

/** `check`: full looks for crisis and acute danger. crisis is for fields about the past, such as an old reaction. */
export function Field({ label, value, onChange, check = 'crisis', hint, ...rest }: {
  label: string; value: string; onChange: (v: string) => void; check?: 'full' | 'crisis' | 'none'; hint?: string;
} & Omit<TextInputProps, 'value' | 'onChange' | 'onChangeText'>) {
  const { show } = useDanger();
  const seen = (v: string): Danger | null => {
    const d = check === 'none' ? null : checkText(v);
    return check === 'crisis' && d === 'emergency' ? null : d;
  };
  return (
    <View style={{ gap: 4 }}>
      <T kind="small">{label}</T>
      <TextInput accessibilityLabel={label} style={[s.input, rest.multiline && { minHeight: 88, textAlignVertical: 'top' }]} value={value}
        placeholderTextColor={c.muted} autoCorrect={false} {...rest}
        onChangeText={(v) => {
          const d = seen(v);
          // In a crisis the answer is not kept.
          onChange(d === 'crisis' ? '' : v);
          if (d && d !== seen(value)) show(d);
        }} />
      {hint ? <T kind="small">{hint}</T> : null}
    </View>
  );
}

/** Tapping the chosen answer again clears it: every question can be left unanswered. */
export function Choice<V extends string | number>({ label, options, value, onChange }: {
  label?: string; options: readonly (readonly [V, string])[]; value: V | null; onChange: (v: V | null) => void;
}) {
  return (
    <View style={{ gap: 4 }}>
      {label ? <T kind="small">{label}</T> : null}
      <Row>{options.map(([v, l]) => <Btn key={v} label={l} selected={v === value} onPress={() => onChange(v === value ? null : v)} />)}</Row>
    </View>
  );
}

const TEN = Array.from({ length: 11 }, (_, i) => [i, String(i)] as const);
export const Score = (p: { label: string; value: number | null; onChange: (v: number | null) => void }) => <Choice {...p} options={TEN} />;

export const Call = ({ number, label }: { number: string; label: string }) => (
  <Btn kind="main" label={`Ring ${number.length === 6 ? `${number.slice(0, 3)} ${number.slice(3)}` : number}: ${label}`}
    onPress={() => void Linking.openURL(`tel:${number.replace(/[^\d+]/g, '')}`).catch(() => {})} />
);

const s = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '700', color: c.text },
  head: { fontSize: 19, fontWeight: '600', color: c.text },
  body: { fontSize: 17, lineHeight: 24, color: c.text },
  small: { fontSize: 15, lineHeight: 20, color: c.muted },
  btn: { minHeight: 44, minWidth: 44, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: c.line, borderRadius: 6, justifyContent: 'center', alignItems: 'center', backgroundColor: c.card, flexShrink: 1 },
  link: { borderWidth: 0, backgroundColor: 'transparent' },
  filled: { backgroundColor: c.dark, borderColor: c.dark },
  btnText: { fontSize: 16, color: c.text, textAlign: 'center' },
  card: { backgroundColor: c.card, borderWidth: 1, borderColor: c.soft, borderRadius: 8, padding: 14, gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  screen: { padding: 16, gap: 14, paddingBottom: 40, width: '100%', maxWidth: 640, alignSelf: 'center' },
  input: { minHeight: 44, borderWidth: 1, borderColor: c.line, borderRadius: 6, padding: 10, fontSize: 17, color: c.text, backgroundColor: '#fff' },
});
