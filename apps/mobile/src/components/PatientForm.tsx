import { useState } from "react";

import { patientProblem, type PatientDetails } from "@saarthi/core/domain/patients";
import type { ActionResult } from "@saarthi/core/types";
import { Button, Chips, Field, Notice } from "./ui";

const same = <const T extends string>(values: readonly T[]) => values.map((value) => ({ value, label: value }));

/** Used to register a patient and to change one. `onSave` moves to another screen when it works. */
export function PatientForm({ start, saveTitle, onSave }: {
  start: PatientDetails;
  saveTitle: string;
  onSave: (details: PatientDetails) => Promise<ActionResult<unknown> | null>;
}) {
  const [form, setForm] = useState(start);
  const [age, setAge] = useState(start.age === null ? "" : String(start.age));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const change = (patch: Partial<PatientDetails>) => setForm((now) => ({ ...now, ...patch }));

  async function save() {
    const problem = patientProblem({ fullName: form.fullName, phone: form.phoneE164, age });
    setError(problem ?? "");
    if (problem) return;
    setBusy(true);
    const result = await onSave({ ...form, age: age ? Number(age) : null });
    setBusy(false);
    if (result && !result.ok) setError(result.error);
  }
  return (
    <>
      <Field label="Full name" value={form.fullName} onChangeText={(fullName) => change({ fullName })} autoCapitalize="words" />
      <Field label="Mobile number" value={form.phoneE164} onChangeText={(phoneE164) => change({ phoneE164 })} keyboardType="phone-pad" placeholder="98765 43210" />
      <Field label="Allergies" value={form.allergies} onChangeText={(allergies) => change({ allergies })} placeholder="e.g. Penicillin. Leave empty if none reported" />
      <Field label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" maxLength={3} />
      <Chips label="Sex" options={same(["Female", "Male", "Other", "Not specified"])} value={form.sex} onChange={(sex) => change({ sex })} />
      <Chips label="Department" value={form.primarySpecialty} onChange={(primarySpecialty) => change({ primarySpecialty })}
        options={[{ value: "DERMATOLOGY", label: "Dermatology" }, { value: "ORTHOPAEDICS", label: "Orthopaedics" }]} />
      <Chips label="Language" options={same(["Hindi", "English", "Hinglish"])} value={form.preferredLanguage}
        onChange={(preferredLanguage) => change({ preferredLanguage })} />
      <Chips label="Agreed to WhatsApp messages later?" value={form.whatsappConsent ? "yes" : "no"}
        onChange={(consent) => change({ whatsappConsent: consent === "yes" })}
        options={[{ value: "no", label: "No" }, { value: "yes", label: "Yes" }]} />
      {error ? <Notice tone="bad">{error}</Notice> : null}
      <Button title={saveTitle} busy={busy} onPress={() => void save()} />
    </>
  );
}
