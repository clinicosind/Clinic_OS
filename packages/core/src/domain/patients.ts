import type { Patient } from "../types.ts";
import { hasNoKnownAllergies } from "./allergies.ts";
import { isValidPhone, normalizeIndianPhone } from "./ist-time.ts";

/** What staff can change on a patient's record. */
export type PatientDetails = Pick<
  Patient,
  "fullName" | "phoneE164" | "age" | "sex" | "preferredLanguage" | "primarySpecialty" | "allergies" | "whatsappConsent"
>;

/** Bookings and follow-ups keep a copy of the number, which can be missing or old, so the patient's own comes first. */
export function contactPhone(
  record: { patientId: string | null; patientPhone: string },
  patients: readonly Pick<Patient, "id" | "phoneE164">[],
): string {
  return patients.find((p) => p.id === record.patientId)?.phoneE164 || record.patientPhone;
}

/** What to fix in a typed form, or null when it can be saved. */
export function patientProblem(form: { fullName: string; phone: string; age: string }): string | null {
  if (form.fullName.trim().length < 2) return "Enter the patient's name.";
  if (!isValidPhone(form.phone)) return "Enter a valid 10-digit Indian mobile number.";
  if (form.age && !(/^\d{1,3}$/.test(form.age) && Number(form.age) <= 120)) return "Enter an age from 0 to 120.";
  return null;
}

const tidy = (details: PatientDetails): PatientDetails => ({
  fullName: details.fullName.trim(),
  phoneE164: normalizeIndianPhone(details.phoneE164),
  age: details.age,
  sex: details.sex,
  preferredLanguage: details.preferredLanguage,
  primarySpecialty: details.primarySpecialty,
  allergies: details.allergies.trim() || "None reported",
  whatsappConsent: details.whatsappConsent,
});

/**
 * Only the fields this person changed, compared with the record as they opened it. Saving the
 * whole form would undo what a colleague saved meanwhile, such as a new allergy.
 */
export function patientChanges(opened: PatientDetails, edited: PatientDetails): Partial<PatientDetails> {
  const before = tidy(opened);
  return Object.fromEntries(
    Object.entries(tidy(edited)).filter(([key, value]) => value !== before[key as keyof PatientDetails]),
  );
}

/** True when saving would leave a patient with a recorded allergy showing none. */
export function clearsAllergies(before: string, after: string): boolean {
  return !hasNoKnownAllergies(before) && hasNoKnownAllergies(after);
}
