import { Text } from "react-native";

import { CONSENT_STATUS_TEXT, consentStatus, NOTICE, NOTICE_VERSION, type ConsentChoice } from "@saarthi/core/domain/consent";
import type { Patient } from "@saarthi/core/types";
import { Card, Chips, Field, Notice, s } from "./ui";

/** Nothing is agreed until staff choose it. */
export const NO_ANSWER: ConsentChoice = {
  treatment: false, whatsapp: false, noticeVersion: NOTICE_VERSION, noticeLanguage: "Hindi",
  givenBy: "PATIENT", guardianName: "", guardianRelation: "",
};
const yesNo = [{ value: "no", label: "No" }, { value: "yes", label: "Yes" }] as const;

/** The notice to read out, and the patient's answers. */
export function ConsentFields({ value, onChange }: { value: ConsentChoice; onChange: (next: ConsentChoice) => void }) {
  const notice = NOTICE[value.noticeLanguage === "Hindi" ? "hi" : "en"];
  const change = (patch: Partial<ConsentChoice>) => onChange({ ...value, ...patch });
  return (
    <>
      <Chips label="Read this notice to the patient" value={value.noticeLanguage} onChange={(noticeLanguage) => change({ noticeLanguage })}
        options={[{ value: "Hindi", label: "Hindi" }, { value: "English", label: "English" }]} />
      <Card>
        <Text style={s.strong}>{notice.title}</Text>
        {notice.points.map((point) => <Text key={point} style={s.body}>• {point}</Text>)}
      </Card>
      <Chips label="Who agreed?" value={value.givenBy}
        onChange={(givenBy) => change(givenBy === "PATIENT" ? { givenBy, guardianName: "", guardianRelation: "" } : { givenBy })}
        options={[{ value: "PATIENT", label: "The patient" }, { value: "GUARDIAN", label: "Parent or guardian" }]} />
      {value.givenBy === "GUARDIAN" && (
        <>
          <Field label="Parent or guardian's name" value={value.guardianName} maxLength={100} autoCapitalize="words"
            onChangeText={(guardianName) => change({ guardianName })} />
          <Field label="Relation to the patient" value={value.guardianRelation} maxLength={50}
            onChangeText={(guardianRelation) => change({ guardianRelation })} />
        </>
      )}
      <Chips label="They agree to the clinic keeping this record" options={yesNo} value={value.treatment ? "yes" : "no"}
        onChange={(answer) => change(answer === "yes" ? { treatment: true } : { treatment: false, whatsapp: false })} />
      <Chips label="They also agree to WhatsApp reminders" options={yesNo} value={value.whatsapp ? "yes" : "no"}
        onChange={(answer) => change({ whatsapp: answer === "yes" })} />
    </>
  );
}

export function ConsentNotice({ patient }: { patient: Pick<Patient, "age" | "consent"> }) {
  const status = consentStatus(patient);
  return <Notice tone={status === "GIVEN" ? "good" : "warn"}>{CONSENT_STATUS_TEXT[status]}</Notice>;
}
