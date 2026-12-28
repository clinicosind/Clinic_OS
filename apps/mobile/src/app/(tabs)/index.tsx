import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Text, View } from "react-native";

import { formatIstTime, formatIstWeekdayShort, getIstDateKey } from "@saarthi/core/domain/ist-time";
import { canDraftClinicalNote } from "@saarthi/core/domain/permissions";
import type { Booking } from "@saarthi/core/types";
import { BookingState, DayChips } from "../../components/clinic-parts";
import { Button, Card, Empty, Pill, Screen, s } from "../../components/ui";
import { useClinic } from "../../lib/clinic";
import { currentDay } from "../../lib/slots";

export default function Today() {
  const router = useRouter();
  const { workspace, bookings } = useClinic();
  const [chosen, setDay] = useState(getIstDateKey());
  const day = currentDay(chosen);
  const shown = bookings.filter(
    (b) => b.state !== "REJECTED" && b.state !== "CANCELLED" && getIstDateKey(new Date(b.startsAt)) === day,
  );
  return (
    <Screen title="Appointments" subtitle={workspace.clinicName}>
      <Button title="New booking" onPress={() => router.push("/booking/new")} />
      <DayChips value={day} onChange={setDay} />
      <Text style={s.title}>{formatIstWeekdayShort(day)} · {shown.length}</Text>
      {shown.length === 0 && <Empty>No appointments on this day.</Empty>}
      {shown.map((b) => <Appointment key={b.id} booking={b} />)}
    </Screen>
  );
}

function Appointment({ booking }: { booking: Booking }) {
  const router = useRouter();
  const { actor, run } = useClinic();
  const [busy, setBusy] = useState(false);
  const confirmed = booking.state === "CONFIRMED" || booking.state === "APPROVED";

  async function act(action: Parameters<typeof run>[0]) {
    setBusy(true);
    const result = await run(action);
    setBusy(false);
    if (!result.ok) Alert.alert("Not saved", result.error);
  }
  function cancel() {
    Alert.alert(`Cancel ${booking.patientName}'s appointment?`, "The app does not message the patient. Please tell them yourself.", [
      { text: "Keep it", style: "cancel" },
      { text: "Cancel appointment", style: "destructive",
        onPress: () => void act((repo, who) => repo.updateBookingStatus(booking.id, "CANCELLED", who)) },
    ]);
  }
  return (
    <Card>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={s.title}>{formatIstTime(booking.startsAt)}</Text>
        <View style={s.wrap}>
          {booking.checkedIn && <Pill tone="good">Checked in</Pill>}
          <BookingState state={booking.state} />
        </View>
      </View>
      <Text style={s.strong}>{booking.patientName}</Text>
      <Text style={s.body}>{booking.intent}</Text>
      <Text style={s.small}>{booking.doctorName} · {booking.visitType}</Text>
      {confirmed && (
        <View style={s.wrap}>
          <Button kind="secondary" busy={busy} title={booking.checkedIn ? "Undo check-in" : "Check in"}
            onPress={() => void act((repo, who) => repo.toggleBookingCheckIn(booking.id, !booking.checkedIn, who))} />
          {booking.patientId && canDraftClinicalNote(actor.role) && (
            <Button kind="secondary" title="Write note"
              onPress={() => router.push({ pathname: "/note/[patientId]", params: { patientId: booking.patientId!, bookingId: booking.id } })} />
          )}
          <Button kind="danger" title="Cancel" disabled={busy} onPress={cancel} />
        </View>
      )}
    </Card>
  );
}
