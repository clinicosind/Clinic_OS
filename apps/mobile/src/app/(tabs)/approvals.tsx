import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Text, View } from "react-native";

import { formatRelativeDayLabel } from "@saarthi/core/domain/ist-time";
import { contactPhone } from "@saarthi/core/domain/patients";
import { canApproveBookings, formatRoleLabel } from "@saarthi/core/domain/permissions";
import type { Booking } from "@saarthi/core/types";
import { Button, CallButton, Card, Empty, Field, Notice, Screen, s } from "../../components/ui";
import { useClinic } from "../../lib/clinic";

export default function Approvals() {
  const { actor, bookings } = useClinic();
  const canAct = canApproveBookings(actor.role);
  const waiting = bookings.filter((b) => b.state === "REVIEW_REQUESTED");
  return (
    <Screen title="Booking approvals" subtitle={`${waiting.length} waiting`}>
      {!canAct && (
        <Notice tone="warn">
          View only. Your role ({formatRoleLabel(actor.role)}) can&apos;t approve or reject bookings.
        </Notice>
      )}
      {waiting.length === 0 && <Empty>Nothing is waiting for approval.</Empty>}
      {waiting.map((b) => <Request key={b.id} booking={b} canAct={canAct} />)}
    </Screen>
  );
}

function Request({ booking, canAct }: { booking: Booking; canAct: boolean }) {
  const router = useRouter();
  const { patients, run } = useClinic();
  const phone = contactPhone(booking, patients);
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  async function approve() {
    setBusy(true);
    const result = await run((repo, who) => repo.approveBooking(booking.id, who));
    setBusy(false);
    if (!result.ok) return setError(result.error);
    Alert.alert("Approved", `Saved to the calendar. No message was sent: WhatsApp/SMS is not set up yet, so please tell ${booking.patientName}.`);
  }
  async function reject() {
    setBusy(true);
    const result = await run((repo, who) => repo.rejectBooking(booking.id, reason, who));
    setBusy(false);
    if (!result.ok) return setError(result.error);
    Alert.alert("Rejected", `No message was sent, so please tell ${booking.patientName}.`);
  }
  return (
    <Card>
      <Text style={s.strong}>{booking.patientName}</Text>
      <Text style={s.body}>{formatRelativeDayLabel(booking.startsAt)} with {booking.doctorName}</Text>
      <Text style={s.body}>{booking.intent}</Text>
      <Text style={s.small}>{phone} · {booking.language}</Text>
      {error ? <Notice tone="bad">{error}</Notice> : null}
      {rejecting ? (
        <>
          <Field label="Reason for rejecting" value={reason} onChangeText={setReason} placeholder="e.g. Doctor not available" />
          <View style={s.wrap}>
            <Button kind="danger" title="Reject booking" busy={busy} onPress={() => void reject()} />
            <Button kind="secondary" title="Back" disabled={busy} onPress={() => setRejecting(false)} />
          </View>
        </>
      ) : (
        <View style={s.wrap}>
          {canAct && (
            <>
              <Button title="Approve" busy={busy} onPress={() => void approve()} />
              <Button kind="secondary" title="Change time" disabled={busy}
                onPress={() => router.push({ pathname: "/booking/[id]", params: { id: booking.id } })} />
              <Button kind="danger" title="Reject" disabled={busy} onPress={() => setRejecting(true)} />
            </>
          )}
          <CallButton phone={phone} />
        </View>
      )}
    </Card>
  );
}
