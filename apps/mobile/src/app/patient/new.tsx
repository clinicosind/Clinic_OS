import { useRouter } from "expo-router";

import { PatientForm } from "../../components/PatientForm";
import { Screen } from "../../components/ui";
import { useClinic } from "../../lib/clinic";

export default function NewPatient() {
  const router = useRouter();
  const { run } = useClinic();
  return (
    <Screen title="Register patient" back>
      <PatientForm
        saveTitle="Save patient"
        askConsent
        start={{
          fullName: "", phoneE164: "", age: null, sex: "Not specified", preferredLanguage: "Hindi",
          primarySpecialty: "DERMATOLOGY", allergies: "",
        }}
        onSave={async (details, consent) => {
          const result = await run((repo, who) => repo.registerPatient({ ...details, consent }, who));
          if (result.ok) router.replace({ pathname: "/patient/[id]", params: { id: result.data.id } });
          return result;
        }}
      />
    </Screen>
  );
}
