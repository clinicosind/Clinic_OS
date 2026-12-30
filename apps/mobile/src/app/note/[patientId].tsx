import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Text, View } from "react-native";

import { addDaysToIstDate, formatIstShortDate, getIstDateKey } from "@saarthi/core/domain/ist-time";
import { validateNoteForSign } from "@saarthi/core/domain/notes";
import { canDraftClinicalNote, canSignClinicalNote } from "@saarthi/core/domain/permissions";
import { visitSpecialty } from "@saarthi/core/domain/specialty";
import type { SaveNoteInput } from "@saarthi/core/store/clinic-repository";
import type { FollowUpPriority, PrescriptionItem } from "@saarthi/core/types";
import { AllergyBanner } from "../../components/clinic-parts";
import { Button, Card, Chips, Empty, Field, Notice, Screen, s } from "../../components/ui";
import { useClinic } from "../../lib/clinic";

const newMedicine = (): PrescriptionItem => ({
  id: `rx-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`, medicine: "", instruction: "", duration: "",
});

export default function NotePage() {
  const params = useLocalSearchParams<{ patientId: string; bookingId?: string; noteId?: string }>();
  const router = useRouter();
  const { actor, patients, doctors, bookings, notes, run } = useClinic();
  const patient = patients.find((p) => p.id === params.patientId);
  const draft = notes.find((n) => n.id === params.noteId && n.noteState === "DRAFT");
  const booking = bookings.find((b) => b.id === (draft?.bookingId ?? params.bookingId));

  const [noteId, setNoteId] = useState(draft?.id);
  const [complaint, setComplaint] = useState(draft?.chiefComplaint ?? booking?.intent ?? "");
  const [diagnosis, setDiagnosis] = useState(draft?.workingDiagnosis ?? "");
  const [medicines, setMedicines] = useState(draft?.prescription.length ? draft.prescription : [newMedicine()]);
  const [followUpDate, setFollowUpDate] = useState(draft?.followUpDate ?? "");
  const [followUpReason, setFollowUpReason] = useState(draft?.followUpReason ?? "");
  const [priority, setPriority] = useState<FollowUpPriority>(draft?.followUpPriority ?? "ROUTINE");
  const [busy, setBusy] = useState<"" | "draft" | "sign">("");
  const [error, setError] = useState("");

  if (!patient) return <Screen title="Consultation note" back><Empty>This patient was not found.</Empty></Screen>;
  if (!canDraftClinicalNote(actor.role)) {
    return <Screen title="Consultation note" back><Notice tone="warn">Only doctors and administrators can write notes.</Notice></Screen>;
  }

  const canSign = canSignClinicalNote(actor);
  const today = getIstDateKey();
  const input = (): SaveNoteInput => ({
    noteId,
    patientId: patient.id,
    bookingId: booking?.id ?? null,
    patientName: patient.fullName,
    specialty: draft?.specialty ?? booking?.specialty ?? visitSpecialty(null, doctors),
    chiefComplaint: complaint,
    workingDiagnosis: diagnosis,
    prescription: medicines.filter((m) => m.medicine.trim()),
    followUpDate: followUpDate || null,
    followUpReason,
    followUpPriority: priority,
  });
  const edit = (id: string, patch: Partial<PrescriptionItem>) =>
    setMedicines((all) => all.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  async function saveDraft() {
    setError("");
    if (!complaint.trim()) return setError("Enter the complaint and history first.");
    setBusy("draft");
    const result = await run((repo, who) => repo.saveNoteDraft(input(), who));
    setBusy("");
    if (!result.ok) return setError(result.error);
    setNoteId(result.data.id);
    Alert.alert("Draft saved", "You can finish and sign it later.");
  }
  function askToSign() {
    setError("");
    const check = validateNoteForSign({ ...actor, ...input() });
    if (!check.ok) return setError(check.error);
    Alert.alert("Sign and lock this note?", "It can't be changed after you sign.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Sign and lock", onPress: () => void sign() },
    ]);
  }
  async function sign() {
    setBusy("sign");
    const result = await run((repo, who) => repo.approveAndLockNote(input(), who));
    setBusy("");
    if (!result.ok) return setError(result.error);
    const { createdFollowUp, followUpError } = result.data;
    router.back();
    Alert.alert("Signed and locked",
      followUpError ? `The note is signed, but the follow-up was not saved (${followUpError}). Add it in Follow-ups.`
      : createdFollowUp ? `Follow-up added for ${formatIstShortDate(createdFollowUp.dueAt)}. No message is sent to the patient.`
      : "No follow-up was added.");
  }

  const followUpOptions = [0, 7, 14, 30].map((days) => {
    const key = days ? addDaysToIstDate(today, days) : "";
    return { value: key, label: days ? `${days} days (${formatIstShortDate(key)})` : "None" };
  });
  // A draft can carry a date picked on the website.
  if (!followUpOptions.some((o) => o.value === followUpDate)) {
    followUpOptions.push({ value: followUpDate, label: formatIstShortDate(followUpDate) });
  }

  return (
    <Screen title="Consultation note" subtitle={patient.fullName} back>
      <AllergyBanner allergies={patient.allergies} />
      <Field label="Complaint and history" value={complaint} onChangeText={setComplaint} multiline />
      <Field label="Working diagnosis" value={diagnosis} onChangeText={setDiagnosis} />
      <Text style={s.title}>Prescription</Text>
      {medicines.map((m, i) => (
        <Card key={m.id}>
          <Field label={`Medicine ${i + 1}`} value={m.medicine} onChangeText={(medicine) => edit(m.id, { medicine })} placeholder="Name and strength" />
          <Field label="How to take it" value={m.instruction} onChangeText={(instruction) => edit(m.id, { instruction })} placeholder="e.g. Twice a day after meals" />
          <Field label="For how long" value={m.duration} onChangeText={(duration) => edit(m.id, { duration })} placeholder="e.g. 5 days" />
          {medicines.length > 1 && (
            <Button kind="danger" title="Remove" onPress={() => setMedicines((all) => all.filter((x) => x.id !== m.id))} />
          )}
        </Card>
      ))}
      <Button kind="secondary" title="Add medicine" onPress={() => setMedicines((all) => [...all, newMedicine()])} />
      <Chips label="Follow-up" options={followUpOptions} value={followUpDate} onChange={setFollowUpDate} />
      {followUpDate ? (
        <>
          <Field label="Follow-up reason" value={followUpReason} onChangeText={setFollowUpReason} />
          <Chips label="Priority" value={priority} onChange={setPriority}
            options={[{ value: "ROUTINE", label: "Routine" }, { value: "PRIORITY", label: "Priority" }]} />
        </>
      ) : null}
      {error ? <Notice tone="bad">{error}</Notice> : null}
      <View style={{ gap: 10 }}>
        <Button kind="secondary" title="Save draft" busy={busy === "draft"} disabled={busy !== ""} onPress={() => void saveDraft()} />
        {canSign ? (
          <Button title="Sign and lock" busy={busy === "sign"} disabled={busy !== ""} onPress={askToSign} />
        ) : (
          <Notice tone="plain">Only a doctor can sign. You can save a draft for them.</Notice>
        )}
      </View>
    </Screen>
  );
}
