import { useHostedAuth } from "@clerk/expo/hosted-auth";
import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ALL_STAFF_ROLES, formatRoleLabel } from "@saarthi/core/domain/permissions";
import type { StaffRole } from "@saarthi/core/types";
import { hasClerk, useAuth } from "../lib/auth";
import { makeSandboxUser, SANDBOX_NAMES } from "../lib/session";
import { colors } from "../theme";
import { Button, Chips, Field, Notice, s } from "./ui";

export function SignIn() {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.nav }}>
      <ScrollView keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 20, gap: 20, paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }}>
        <View>
          <Text accessibilityRole="header" style={{ color: "#fff", fontSize: 30, fontWeight: "800" }}>Saarthi Clinic OS</Text>
          <Text style={{ color: "#c3d0dc", fontSize: 15, marginTop: 4 }}>For clinic staff</Text>
        </View>
        {hasClerk ? <ClerkSignIn /> : <SandboxSignIn />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const Panel = ({ children }: { children: ReactNode }) => (
  <View style={[s.card, { padding: 18, gap: 14 }]}>{children}</View>
);

/** Opens Clerk's own sign-in page in the phone's secure browser, so the app never sees a password. */
function ClerkSignIn() {
  const { startHostedAuth } = useHostedAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function open(mode: "sign-in" | "sign-up") {
    setBusy(true);
    setError("");
    try {
      await startHostedAuth({ mode });
    } catch {
      setError("Could not sign you in. Check your connection and try again.");
    }
    setBusy(false);
  }
  return (
    <Panel>
      {error ? <Notice tone="bad">{error}</Notice> : null}
      <Button title="Sign in" busy={busy} onPress={() => void open("sign-in")} />
      <Button title="Create an account" kind="secondary" disabled={busy} onPress={() => void open("sign-up")} />
    </Panel>
  );
}

function SandboxSignIn() {
  const { enterSandbox } = useAuth();
  const [role, setRole] = useState<StaffRole>("RECEPTIONIST");
  const [fullName, setFullName] = useState("");
  const [clinicName, setClinicName] = useState("");
  return (
    <Panel>
      <Text style={s.title}>Preview Sandbox</Text>
      <Notice tone="warn">
        Real sign-in is not connected yet. Try the app with example patients. Everything stays on this
        phone, so please don&apos;t enter real patient details.
      </Notice>
      <Chips label="Try it as" value={role} onChange={setRole}
        options={ALL_STAFF_ROLES.map((r) => ({ value: r, label: formatRoleLabel(r) }))} />
      <Field label="Your name" value={fullName} onChangeText={setFullName} placeholder={SANDBOX_NAMES[role]} />
      <Field label="Clinic name" value={clinicName} onChangeText={setClinicName} placeholder="Saarthi Clinic" />
      <Button title="Enter Preview Sandbox" onPress={() => enterSandbox?.(makeSandboxUser({ role, fullName, clinicName }))} />
    </Panel>
  );
}
