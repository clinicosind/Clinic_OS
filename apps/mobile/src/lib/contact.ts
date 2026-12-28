import type { FollowUpTask, Patient } from "@saarthi/core/types";

/** A follow-up made by signing a note is saved without a number, so use the patient's own. */
export function followUpPhone(task: FollowUpTask, patients: readonly Patient[]): string {
  return task.patientPhone || patients.find((p) => p.id === task.patientId)?.phoneE164 || "";
}

/** Example numbers may belong to real people, so the sandbox never dials. */
export function dialUrl(phone: string, mode: "supabase" | "sandbox"): string | null {
  return mode === "sandbox" ? null : `tel:${phone}`;
}
