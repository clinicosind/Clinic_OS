import Constants from "expo-constants";
import { Alert, Text } from "react-native";

import { ALL_STAFF_ROLES, formatRoleLabel } from "@saarthi/core/domain/permissions";
import { Button, Card, Chips, Screen, s } from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { useClinic } from "../../lib/clinic";
import { makeSandboxUser } from "../../lib/session";

export default function Account() {
  const { user, signOut, enterSandbox } = useAuth();
  const { workspace, mode, resetDemo } = useClinic();
  if (!user) return null;
  return (
    <Screen title="Account">
      <Card>
        <Text style={s.title}>{user.fullName}</Text>
        <Text style={s.body}>{workspace.clinicName}</Text>
        <Text style={s.small}>{formatRoleLabel(workspace.role, workspace.isOwner, workspace.isDoctor)}</Text>
        <Text style={s.small}>
          {mode === "supabase" ? "Connected to your clinic's live records" : "Example data, saved on this phone only"}
        </Text>
      </Card>
      {enterSandbox && (
        <Card>
          <Chips label="Try another role" value={workspace.role}
            options={ALL_STAFF_ROLES.map((r) => ({ value: r, label: formatRoleLabel(r) }))}
            onChange={(role) => enterSandbox(makeSandboxUser({ role, fullName: "", clinicName: user.clinicName }))} />
        </Card>
      )}
      {resetDemo && (
        <Button kind="secondary" title="Reset example data"
          onPress={() => Alert.alert("Reset example data?", "Everything you added in the sandbox on this phone is deleted.", [
            { text: "Keep it", style: "cancel" },
            { text: "Reset", style: "destructive", onPress: resetDemo },
          ])} />
      )}
      <Button kind="danger" title="Sign out" onPress={() => void signOut()} />
      <Text style={[s.small, { textAlign: "center" }]}>Saarthi Clinic OS {Constants.expoConfig?.version}</Text>
    </Screen>
  );
}
