import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

import { clearsAllergies, patientChanges } from "@saarthi/core/domain/patients";
import type { Patient } from "@saarthi/core/types";
import { PatientForm } from "../../../components/PatientForm";
import { Empty, Screen } from "../../../components/ui";
import { useClinic } from "../../../lib/clinic";

const confirmClearing = (allergies: string) =>
  new Promise<boolean>((answer) =>
    Alert.alert("Remove the recorded allergy?", `This patient's record says: ${allergies}. After saving, no allergy warning is shown.`, [
      { text: "Keep it", style: "cancel", onPress: () => answer(false) },
      { text: "Remove", style: "destructive", onPress: () => answer(true) },
    ], { cancelable: false }));

export default function EditPatient() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { patients } = useClinic();
  const patient = patients.find((p) => p.id === id);
  return (
    <Screen title="Edit patient" back>
      {patient ? <Edit key={id} patient={patient} /> : <Empty>This patient was not found.</Empty>}
    </Screen>
  );
}

function Edit({ patient }: { patient: Patient }) {
  const router = useRouter();
  const { run } = useClinic();
  // The record as first shown. The app reloads by itself, and changes must be compared with what this person saw.
  const [opened] = useState(patient);
  return (
    <PatientForm
      saveTitle="Save changes"
      start={opened}
      onSave={async (details) => {
        const changes = patientChanges(opened, details);
        if (Object.keys(changes).length > 0) {
          if (changes.allergies !== undefined && clearsAllergies(patient.allergies, changes.allergies)
            && !(await confirmClearing(patient.allergies))) return null;
          const result = await run((repo, who) => repo.updatePatient(patient.id, changes, who));
          if (!result.ok) return result;
        }
        router.back();
        return null;
      }}
    />
  );
}
