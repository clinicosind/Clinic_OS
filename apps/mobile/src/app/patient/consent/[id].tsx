import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

import { consentProblem, type ConsentChoice } from "@saarthi/core/domain/consent";
import type { Patient } from "@saarthi/core/types";
import { ConsentFields, ConsentNotice, NO_ANSWER } from "../../../components/ConsentFields";
import { Button, Empty, Notice, Screen } from "../../../components/ui";
import { useClinic } from "../../../lib/clinic";

export default function PatientConsent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { patients } = useClinic();
  const patient = patients.find((p) => p.id === id);
  return (
    <Screen title="Patient's agreement" back>
      {patient ? <Answer key={id} patient={patient} /> : <Empty>This patient was not found.</Empty>}
    </Screen>
  );
}

function Answer({ patient }: { patient: Patient }) {
  const router = useRouter();
  const { run } = useClinic();
  const [choice, setChoice] = useState(NO_ANSWER);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(answer: ConsentChoice) {
    const problem = consentProblem(answer, patient.age);
    setError(problem?.error ?? "");
    if (problem) return;
    setBusy(true);
    const result = await run((repo, who) => repo.recordConsent(patient.id, answer, who));
    setBusy(false);
    if (result.ok) router.back();
    else setError(result.error);
  }
  const withdraw = () =>
    Alert.alert("Patient withdraws?", "This saves that they no longer agree, and turns WhatsApp reminders off.", [
      { text: "Cancel", style: "cancel" },
      { text: "Withdraw", style: "destructive", onPress: () => void save({
        ...NO_ANSWER,
        givenBy: patient.consent?.givenBy ?? "PATIENT",
        guardianName: patient.consent?.guardianName ?? "",
        guardianRelation: patient.consent?.guardianRelation ?? "",
      }) },
    ]);

  return (
    <>
      <ConsentNotice patient={patient} />
      <ConsentFields value={choice} onChange={setChoice} />
      {error ? <Notice tone="bad">{error}</Notice> : null}
      <Button title="Save the answer" busy={busy} disabled={!choice.treatment} onPress={() => void save(choice)} />
      {patient.consent?.granted && <Button kind="danger" title="Patient withdraws" disabled={busy} onPress={withdraw} />}
    </>
  );
}
