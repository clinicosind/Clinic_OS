/** Suggestions only: a doctor can type anything. */
export const COMMON_SPECIALTIES = [
  "General medicine", "Family medicine", "Paediatrics", "Gynaecology", "Dentistry", "ENT", "Eye care", "Dermatology",
  "Orthopaedics", "Physiotherapy", "Cardiology", "Diabetes care", "Psychiatry", "Radiology", "Ayurveda", "Homeopathy",
] as const;

/** Saved when nobody named a specialty. */
export const GENERAL = "GENERAL";

/** Rows saved before clinics could type their own words hold these codes. */
const CODES: Record<string, string> = { DERMATOLOGY: "Dermatology", ORTHOPAEDICS: "Orthopaedics", [GENERAL]: "General" };

export const specialtyLabel = (saved: string): string => CODES[saved] ?? saved;

/** What to save for typed text. */
export const cleanSpecialty = (typed: string): string => typed.trim().replace(/\s+/g, " ") || GENERAL;

/** What to fix, or null when it can be saved. */
export function specialtyProblem(typed: string): string | null {
  const { length } = cleanSpecialty(typed);
  return length < 2 || length > 60 ? "Enter a specialty of 2 to 60 letters, or leave it empty." : null;
}

/** A visit's specialty comes from its booking. Without one, it is the doctor's in a one-doctor clinic. */
export function visitSpecialty(booking: { specialty: string } | null | undefined, doctors: readonly { specialty: string }[]): string {
  return booking?.specialty ?? (doctors.length === 1 ? doctors[0].specialty : GENERAL);
}
