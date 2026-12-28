import "../lib/phone";

import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { SignIn } from "../components/SignIn";
import { Button, Notice } from "../components/ui";
import { AuthProvider, useAuth } from "../lib/auth";
import { ClinicProvider } from "../lib/clinic";
import { colors } from "../theme";

const Opening = () => (
  <View style={{ flex: 1, justifyContent: "center", backgroundColor: colors.nav }}>
    <ActivityIndicator color="#fff" accessibilityLabel="Opening" />
  </View>
);

function Gate() {
  const { ready, user, signOut } = useAuth();
  if (!ready) return <Opening />;
  if (!user) return <SignIn />;
  // A new person gets a new provider, so nobody sees the last person's patients.
  return (
    <ClinicProvider key={user.id} user={user}
      waiting={(error, retry, loading) => error === null ? <Opening /> : (
        <View style={{ flex: 1, justifyContent: "center", gap: 12, padding: 20, backgroundColor: colors.nav }}>
          <Notice tone="bad">{error}</Notice>
          <Button title="Try again" busy={loading} onPress={retry} />
          <Button title="Sign out" kind="secondary" onPress={() => void signOut()} />
        </View>
      )}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }} />
    </ClinicProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
