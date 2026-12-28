import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import type { ComponentProps } from "react";
import type { ColorValue } from "react-native";

import { useClinic } from "../../lib/clinic";
import { colors } from "../../theme";

const icon = (name: ComponentProps<typeof Ionicons>["name"]) =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} color={color as string} size={size} />;
  };

export default function TabsLayout() {
  const { bookings } = useClinic();
  const waiting = bookings.filter((b) => b.state === "REVIEW_REQUESTED").length;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.teal, tabBarInactiveTintColor: colors.muted }}>
      <Tabs.Screen name="index" options={{ title: "Today", tabBarIcon: icon("calendar-outline") }} />
      <Tabs.Screen name="approvals"
        options={{ title: "Approvals", tabBarIcon: icon("checkmark-circle-outline"), tabBarBadge: waiting || undefined }} />
      <Tabs.Screen name="patients" options={{ title: "Patients", tabBarIcon: icon("people-outline") }} />
      <Tabs.Screen name="follow-ups" options={{ title: "Follow-ups", tabBarIcon: icon("refresh-outline") }} />
      <Tabs.Screen name="account" options={{ title: "Account", tabBarIcon: icon("person-circle-outline") }} />
    </Tabs>
  );
}
