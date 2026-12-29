import { useState } from "react";

import { registrationConsentProblem, type ConsentChoice } from "@saarthi/core/domain/consent";
import { patientProblem, type PatientDetails } from "@saarthi/core/domain/patients";
import type { ActionResult } from "@saarthi/core/types";
import { ConsentFields, NO_ANSWER } from "./ConsentFields";
import { Button, Chips, Field, Notice } from "./ui";

const same = <const T extends string>(values: readonly T[]) => values.map((value) => ({ value, label: value }));

/** Used to register a patient and to change one. `onSave` moves to another screen when it works. */
export function PatientForm({ start, saveTitle, askConsent = false, onSave }: {
  start: PatientDetails;
  saveTitle: string;
  /** For a new patient. Later answers are recorded on the patient's page. */
  askConsent?: boolean;
  onSave: (details: PatientDetails, consent: ConsentChoice) => Promise<ActionResult<unknown> | null>;
}) {
  const [form, setForm] = useState(start);
  const [age, setAge] = useState(start.age === null ? "" : String(start.age));
  const [consent, setConsent] = useState(NO_ANSWER);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const change = (patch: Partial<PatientDetails>) => setForm((now) => ({ ...now, ...patch }));

  async function save() {
    const problem = patientProblem({ fullName: form.fullName, phone: form.phoneE164, age })
      ?? (askConsent ? registrationConsentProblem(consent, age ? Number(age) : null)?.error : null)
      ?? null;
    setError(problem ?? "");
    if (problem) return;
    setBusy(true);
    const result = await onSave({ ...form, age: age ? Number(age) : null }, consent);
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
      {askConsent && <ConsentFields value={consent} onChange={setConsent} />}
      {error ? <Notice tone="bad">{error}</Notice> : null}
      <Button title={saveTitle} busy={busy} onPress={() => void save()} />
    </>
  );
}
