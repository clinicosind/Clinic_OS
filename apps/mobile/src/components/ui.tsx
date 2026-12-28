import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import {
  ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Linking, Modal, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useClinic } from "../lib/clinic";
import { dialUrl } from "../lib/contact";
import { colors } from "../theme";

type Tone = "good" | "warn" | "bad" | "plain";
const TONES: Record<Tone, { bg: string; fg: string }> = {
  good: { bg: colors.tealSoft, fg: colors.teal },
  warn: { bg: colors.amberSoft, fg: colors.amber },
  bad: { bg: colors.dangerSoft, fg: colors.danger },
  plain: { bg: colors.greySoft, fg: colors.ink },
};

/** A signed-in page: title, the sandbox label, load errors, and pull to refresh on tabs. */
export function Screen({ title, subtitle, back, action, children }: {
  title: string;
  subtitle?: string;
  back?: boolean;
  action?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { mode, loading, loadError, refresh } = useClinic();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.canvas }}>
      <View style={[s.header, { paddingTop: insets.top + 10 }]}>
        <View style={s.row}>
          {back && (
            <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} onPress={() => router.back()}>
              <Ionicons name="chevron-back" size={26} color="#fff" />
            </Pressable>
          )}
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={s.headerTitle}>{title}</Text>
            {subtitle ? <Text style={s.headerSub}>{subtitle}</Text> : null}
          </View>
          {action}
        </View>
      </View>
      {mode === "sandbox" && (
        <Text style={s.sandbox}>Preview sandbox · example data, saved on this phone only</Text>
      )}
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: back ? insets.bottom + 24 : 24 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={back ? undefined : <RefreshControl refreshing={loading} onRefresh={() => void refresh()} />}
      >
        {loadError && <Notice tone="bad">{loadError}</Notice>}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Card({ children, onPress, label }: { children: ReactNode; onPress?: () => void; label?: string }) {
  if (!onPress) return <View style={s.card}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [s.card, pressed && { opacity: 0.7 }]}>
      {children}
    </Pressable>
  );
}

export function Notice({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <View accessibilityRole={tone === "bad" ? "alert" : undefined} style={[s.notice, { backgroundColor: TONES[tone].bg }]}>
      <Text style={{ color: TONES[tone].fg, fontSize: 14, lineHeight: 20 }}>{children}</Text>
    </View>
  );
}

export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <Text style={[s.pill, { backgroundColor: TONES[tone].bg, color: TONES[tone].fg }]}>{children}</Text>
  );
}

export function Button({ title, onPress, kind = "primary", busy, disabled }: {
  title: string;
  onPress: () => void;
  kind?: "primary" | "secondary" | "danger";
  busy?: boolean;
  disabled?: boolean;
}) {
  const off = busy || disabled;
  const fg = kind === "primary" ? "#fff" : kind === "danger" ? colors.danger : colors.ink;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: off, busy }} disabled={off} onPress={onPress}
      style={({ pressed }) => [
        s.button,
        kind === "primary" ? { backgroundColor: colors.teal, borderColor: colors.teal } : null,
        (off || pressed) && { opacity: 0.5 },
      ]}>
      {busy ? <ActivityIndicator color={fg} /> : <Text style={{ color: fg, fontWeight: "700", fontSize: 15 }}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, ...input }: { label: string } & TextInputProps) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      {/* Autocorrect can turn a medicine or a person's name into another word. */}
      <TextInput accessibilityLabel={label} placeholderTextColor="#8a97a5" autoCorrect={false} spellCheck={false} {...input}
        style={[s.input, input.multiline && { minHeight: 96, textAlignVertical: "top" }]} />
    </View>
  );
}

export function Chips<T extends string>({ label, options, value, onChange, oneLine }: {
  label?: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  /** Scrolls sideways instead of wrapping, for long lists such as days. */
  oneLine?: boolean;
  onChange: (value: T) => void;
}) {
  const chips = options.map((o) => {
    const on = o.value === value;
    return (
      <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: on }}
        onPress={() => onChange(o.value)} style={[s.chip, on && { backgroundColor: colors.nav, borderColor: colors.nav }]}>
        <Text style={{ color: on ? "#fff" : colors.ink, fontSize: 14, fontWeight: "600" }}>{o.label}</Text>
      </Pressable>
    );
  });
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      {oneLine ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
          style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
          {chips}
        </ScrollView>
      ) : (
        <View style={s.wrap}>{chips}</View>
      )}
    </View>
  );
}

/** A long list to choose from, opened full screen and searchable. */
export function Picker({ label, options, value, onChange }: {
  label: string;
  options: readonly { value: string; label: string; detail?: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const shown = options.filter((o) => `${o.label} ${o.detail ?? ""}`.toLowerCase().includes(query));
  const close = () => { setOpen(false); setSearch(""); };
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Choose ${label}`} onPress={() => setOpen(true)} style={[s.input, s.row]}>
        <Text style={{ flex: 1, fontSize: 16, color: colors.ink }}>
          {options.find((o) => o.value === value)?.label ?? "Choose…"}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={close}>
        <View style={{ flex: 1, padding: 16, gap: 12, paddingTop: insets.top + 12, backgroundColor: colors.canvas }}>
          <View style={s.row}>
            <Text style={[s.title, { flex: 1 }]}>{label}</Text>
            <Button title="Close" kind="secondary" onPress={close} />
          </View>
          {options.length > 8 && <Field label="Search" value={search} onChangeText={setSearch} autoCorrect={false} />}
          <FlatList data={shown} keyExtractor={(o) => o.value} keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 8, paddingBottom: insets.bottom + 16 }}
            ListEmptyComponent={<Empty>Nothing found.</Empty>}
            renderItem={({ item }) => (
              <Card label={item.label} onPress={() => { onChange(item.value); close(); }}>
                <Text style={s.strong}>{item.label}</Text>
                {item.detail ? <Text style={s.small}>{item.detail}</Text> : null}
              </Card>
            )} />
        </View>
      </Modal>
    </View>
  );
}

export function CallButton({ phone }: { phone: string }) {
  const { mode } = useClinic();
  if (!phone) return null;
  function call() {
    const url = dialUrl(phone, mode);
    if (!url) return Alert.alert("Example patient", "Calling is off in the Preview Sandbox.");
    Linking.openURL(url).catch(() => Alert.alert("Can't call from this device", `The number is ${phone}.`));
  }
  return <Button title="Call" kind="secondary" onPress={call} />;
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <Text style={{ color: colors.muted, textAlign: "center", paddingVertical: 24, fontSize: 15 }}>{children}</Text>
);

export const s = StyleSheet.create({
  header: { backgroundColor: colors.nav, paddingHorizontal: 16, paddingBottom: 14 },
  headerTitle: { color: "#fff", fontSize: 22, fontWeight: "700" },
  headerSub: { color: "#c3d0dc", fontSize: 13, marginTop: 2 },
  sandbox: { backgroundColor: colors.amberSoft, color: colors.amber, fontSize: 12, fontWeight: "600", textAlign: "center", padding: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  card: { backgroundColor: colors.panel, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 8 },
  notice: { borderRadius: 12, padding: 12 },
  pill: { alignSelf: "flex-start", borderRadius: 999, overflow: "hidden", paddingHorizontal: 10, paddingVertical: 4, fontSize: 12, fontWeight: "700" },
  button: { minHeight: 46, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  label: { color: colors.ink, fontSize: 14, fontWeight: "600" },
  input: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, fontSize: 16, color: colors.ink },
  chip: { minHeight: 40, justifyContent: "center", paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: "#fff" },
  title: { color: colors.ink, fontSize: 18, fontWeight: "700" },
  strong: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  body: { color: colors.ink, fontSize: 15, lineHeight: 21 },
  small: { color: colors.muted, fontSize: 13, lineHeight: 18 },
});
