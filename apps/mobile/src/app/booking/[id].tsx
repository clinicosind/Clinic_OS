import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Text } from "react-native";

import { formatRelativeDayLabel, getIstDateKey } from "@saarthi/core/domain/ist-time";
import { canApproveBookings } from "@saarthi/core/domain/permissions";
import { SlotPicker, type SlotChoice } from "../../components/clinic-parts";
import { Button, Card, Empty, Notice, Screen, s } from "../../components/ui";
import { useClinic } from "../../lib/clinic";
import { bookingMinutes } from "../../lib/slots";

/** Moves a waiting booking to a free time and approves it. */
export default function ChangeTime() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { actor, bookings, run } = useClinic();
  const booking = bookings.find((b) => b.id === id);
  const [slot, setSlot] = useState<SlotChoice>({
    doctorId: booking?.doctorId ?? "",
    dateKey: booking && getIstDateKey(new Date(booking.startsAt)) > getIstDateKey()
      ? getIstDateKey(new Date(booking.startsAt))
      : getIstDateKey(),
    minutes: booking ? bookingMinutes(booking) : 20,
    startsAt: "",
    endsAt: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!booking) return <Screen title="Change time" back><Empty>This booking was not found.</Empty></Screen>;

  async function save() {
    setError("");
    if (!slot.startsAt) return setError("Choose a free time.");
    setBusy(true);
    const result = await run((repo, who) => repo.rescheduleBooking(
      id, { doctorId: slot.doctorId, startsAt: slot.startsAt, endsAt: slot.endsAt, approve: true }, who,
    ));
    setBusy(false);
    if (!result.ok) return setError(result.error);
    router.back();
    Alert.alert("Moved and approved",
      `${formatRelativeDayLabel(result.data.startsAt)} with ${result.data.doctorName}. No message was sent, so please tell ${result.data.patientName}.`);
  }
  return (
    <Screen title="Change time" back>
      <Card>
        <Text style={s.strong}>{booking.patientName}</Text>
        <Text style={s.body}>Now: {formatRelativeDayLabel(booking.startsAt)} with {booking.doctorName}</Text>
      </Card>
      <SlotPicker value={slot} onChange={setSlot} ignoreBookingId={id} />
      {error ? <Notice tone="bad">{error}</Notice> : null}
      <Button title="Move and approve" busy={busy} disabled={!canApproveBookings(actor.role)} onPress={() => void save()} />
    </Screen>
  );
}
