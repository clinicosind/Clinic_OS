import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";

import { addDaysToIstDate, buildIstIso, formatIstShortDate, getIstDateKey } from "@saarthi/core/domain/ist-time";
import type { FollowUpPriority } from "@saarthi/core/types";
import { Button, Chips, Field, Notice, Picker, Screen } from "../../components/ui";
import { useClinic } from "../../lib/clinic";

export default function NewFollowUp() {
  const params = useLocalSearchParams<{ patientId?: string }>();
  const router = useRouter();
  const { actor, patients, doctors, run } = useClinic();
  const today = getIstDateKey();
  const [patientId, setPatientId] = useState(params.patientId ?? "");
  const [doctorId, setDoctorId] = useState(doctors[0]?.id ?? "");
  const [reason, setReason] = useState("");
  const [due, setDue] = useState(addDaysToIstDate(today, 7));
  const [priority, setPriority] = useState<FollowUpPriority>("ROUTINE");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setError("");
    const patient = patients.find((p) => p.id === patientId);
    if (!patient) return setError("Choose a patient.");
    const doctor = doctors.find((d) => d.id === doctorId);
    setBusy(true);
    const result = await run((repo, who) => repo.createFollowUp({
      patientId: patient.id, doctorId: doctor?.id ?? null, patientName: patient.fullName,
      patientPhone: patient.phoneE164, doctorName: doctor?.displayName ?? actor.name, reason,
      dueAt: buildIstIso(due, "10:00"), priority, channel: "STAFF_CALL",
    }, who));
    setBusy(false);
    if (!result.ok) return setError(result.error);
    router.back();
  }
  return (
    <Screen title="New follow-up" back>
      <Picker label="Patient" value={patientId} onChange={setPatientId}
        options={patients.map((p) => ({ value: p.id, label: p.fullName, detail: p.phoneE164 }))} />
      <Field label="Reason" value={reason} onChangeText={setReason} placeholder="e.g. Check the rash has cleared" />
      <Chips label="Due" value={due} onChange={setDue}
        options={[0, 1, 3, 7, 14, 30].map((d) => {
          const key = addDaysToIstDate(today, d);
          return { value: key, label: d === 0 ? "Today" : `${formatIstShortDate(key)} (+${d})` };
        })} />
      <Chips label="Doctor" options={doctors.map((d) => ({ value: d.id, label: d.displayName }))} value={doctorId} onChange={setDoctorId} />
      <Chips label="Priority" value={priority} onChange={setPriority}
        options={[{ value: "ROUTINE", label: "Routine" }, { value: "PRIORITY", label: "Priority" }]} />
      <Notice tone="plain">This adds a call for staff to make. The app does not message the patient.</Notice>
      {error ? <Notice tone="bad">{error}</Notice> : null}
      <Button title="Add follow-up" busy={busy} onPress={() => void save()} />
    </Screen>
  );
}
