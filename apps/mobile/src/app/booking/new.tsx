import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

import { bookingFormSchema } from "@saarthi/core/domain/bookings";
import { formatIst24Hour, formatRelativeDayLabel, getIstDateKey, isValidPhone, normalizeIndianPhone } from "@saarthi/core/domain/ist-time";
import { canApproveBookings } from "@saarthi/core/domain/permissions";
import type { VisitType } from "@saarthi/core/types";
import { SlotPicker, type SlotChoice } from "../../components/clinic-parts";
import { Button, Chips, Field, Notice, Picker, Screen } from "../../components/ui";
import { useClinic } from "../../lib/clinic";

const WALK_IN = "walk-in";
const VISITS: VisitType[] = ["New patient", "Follow-up", "Procedure review", "Walk-in"];

export default function NewBooking() {
  const params = useLocalSearchParams<{ patientId?: string }>();
  const router = useRouter();
  const { actor, doctors, patients, automationRules, run } = useClinic();
  const canConfirm = canApproveBookings(actor.role);

  const [patientId, setPatientId] = useState(params.patientId ?? "");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [slot, setSlot] = useState<SlotChoice>({
    doctorId: doctors.find((d) => d.status !== "ON_LEAVE")?.id ?? "",
    dateKey: getIstDateKey(),
    minutes: automationRules.defaultSlotMinutes,
    startsAt: "",
    endsAt: "",
  });
  const [visitType, setVisitType] = useState<VisitType>("New patient");
  const [intent, setIntent] = useState("");
  const [confirmNow, setConfirmNow] = useState(canConfirm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Pressing twice, or retrying after a lost connection, must not book twice.
  const [idempotencyKey] = useState(() => `bk-phone-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`);

  async function save() {
    setError("");
    const patient = patients.find((p) => p.id === patientId) ?? null;
    if (!patient && patientId !== WALK_IN) return setError("Choose a patient.");
    const doctor = doctors.find((d) => d.id === slot.doctorId);
    if (!doctor || !slot.startsAt) return setError("Choose a doctor and a free time.");
    const patientName = patient?.fullName ?? name;
    const patientPhone = patient?.phoneE164 ?? phone;
    const language = patient?.preferredLanguage ?? "Hindi";
    const form = bookingFormSchema.safeParse({
      patientName, patientPhone, doctorId: doctor.id, dateKey: slot.dateKey,
      startTime: formatIst24Hour(slot.startsAt), durationMinutes: slot.minutes, visitType, language, intent,
    });
    if (!form.success) return setError(form.error.issues[0].message);
    if (!isValidPhone(patientPhone)) return setError("Enter a valid 10-digit Indian mobile number.");

    setBusy(true);
    const result = await run((repo, who) => repo.createBooking({
      patientId: patient?.id ?? null, doctorId: doctor.id, patientName,
      patientPhone: normalizeIndianPhone(patientPhone), doctorName: doctor.displayName,
      specialty: doctor.specialty, startsAt: slot.startsAt, endsAt: slot.endsAt,
      state: confirmNow ? "CONFIRMED" : "REVIEW_REQUESTED", source: confirmNow ? "STAFF" : "WEB",
      visitType, language, intent: intent.trim() || `${visitType} visit`, idempotencyKey,
    }, who));
    setBusy(false);
    if (!result.ok) return setError(result.error);
    router.back();
    Alert.alert(
      confirmNow ? "Appointment confirmed" : "Sent for approval",
      `${result.data.patientName}, ${formatRelativeDayLabel(result.data.startsAt)}. No message was sent, so please tell the patient.`,
    );
  }

  return (
    <Screen title="New booking" back>
      <Picker label="Patient" value={patientId} onChange={setPatientId}
        options={[
          { value: WALK_IN, label: "Not registered yet", detail: "Type a name and number" },
          ...patients.map((p) => ({ value: p.id, label: p.fullName, detail: p.phoneE164 })),
        ]} />
      {patientId === WALK_IN && (
        <>
          <Field label="Patient name" value={name} onChangeText={setName} />
          <Field label="Mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="98765 43210" />
        </>
      )}
      <SlotPicker value={slot} onChange={setSlot} />
      <Chips label="Visit type" options={VISITS.map((v) => ({ value: v, label: v }))} value={visitType} onChange={setVisitType} />
      <Field label="Reason or symptoms" value={intent} onChangeText={setIntent} maxLength={400} placeholder="e.g. Itchy rash for 3 days" />
      {canConfirm ? (
        <Chips label="Save as" value={confirmNow ? "now" : "hold"} onChange={(v) => setConfirmNow(v === "now")}
          options={[{ value: "now", label: "Confirm now" }, { value: "hold", label: "Needs approval" }]} />
      ) : (
        <Notice tone="plain">Your booking goes to a colleague for approval.</Notice>
      )}
      {error ? <Notice tone="bad">{error}</Notice> : null}
      <Button title={confirmNow ? "Confirm appointment" : "Send for approval"} busy={busy} onPress={() => void save()} />
    </Screen>
  );
}
