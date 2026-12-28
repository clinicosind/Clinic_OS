import "../lib/phone";

import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { SignIn } from "../components/SignIn";
import { AuthProvider, useAuth } from "../lib/auth";
import { ClinicProvider } from "../lib/clinic";
import { colors } from "../theme";

function Gate() {
  const { ready, user } = useAuth();
  if (!ready) {
    return (
      <View style={{ flex: 1, justifyContent: "center", backgroundColor: colors.nav }}>
        <ActivityIndicator color="#fff" accessibilityLabel="Opening" />
      </View>
    );
  }
  if (!user) return <SignIn />;
  // A new person gets a new provider, so nobody sees the last person's patients.
  return (
    <ClinicProvider key={user.id} user={user}>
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
