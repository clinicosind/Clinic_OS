import { useRouter } from "expo-router";
import { useState } from "react";

import type { Patient, Specialty } from "@saarthi/core/types";
import { Button, Chips, Field, Notice, Screen } from "../../components/ui";
import { useClinic } from "../../lib/clinic";

const same = <const T extends string>(values: readonly T[]) => values.map((value) => ({ value, label: value }));

export default function NewPatient() {
  const router = useRouter();
  const { run } = useClinic();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [sex, setSex] = useState("Not specified");
  const [language, setLanguage] = useState<Patient["preferredLanguage"]>("Hindi");
  const [specialty, setSpecialty] = useState<Specialty>("DERMATOLOGY");
  const [allergies, setAllergies] = useState("");
  const [consent, setConsent] = useState<"yes" | "no">("no");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setError("");
    if (fullName.trim().length < 2) return setError("Enter the patient's name.");
    if (age && !(/^\d{1,3}$/.test(age) && Number(age) <= 120)) return setError("Enter an age from 0 to 120.");
    setBusy(true);
    const result = await run((repo, who) => repo.registerPatient({
      fullName, phoneE164: phone, age: age ? Number(age) : null, sex, preferredLanguage: language,
      primarySpecialty: specialty, allergies, whatsappConsent: consent === "yes",
    }, who));
    setBusy(false);
    if (!result.ok) return setError(result.error);
    router.replace({ pathname: "/patient/[id]", params: { id: result.data.id } });
  }
  return (
    <Screen title="Register patient" back>
      <Field label="Full name" value={fullName} onChangeText={setFullName} autoCapitalize="words" />
      <Field label="Mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="98765 43210" />
      <Field label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" maxLength={3} />
      <Chips label="Sex" options={same(["Female", "Male", "Other", "Not specified"])} value={sex} onChange={setSex} />
      <Field label="Allergies" value={allergies} onChangeText={setAllergies} placeholder="e.g. Penicillin. Leave empty if none reported" />
      <Chips label="Department" value={specialty} onChange={setSpecialty}
        options={[{ value: "DERMATOLOGY", label: "Dermatology" }, { value: "ORTHOPAEDICS", label: "Orthopaedics" }]} />
      <Chips label="Language" options={same(["Hindi", "English", "Hinglish"])} value={language} onChange={setLanguage} />
      <Chips label="Agreed to WhatsApp messages later?" value={consent} onChange={setConsent}
        options={[{ value: "no", label: "No" }, { value: "yes", label: "Yes" }]} />
      {error ? <Notice tone="bad">{error}</Notice> : null}
      <Button title="Save patient" busy={busy} onPress={() => void save()} />
    </Screen>
  );
}
