import { NOTICE_VERSION, type ConsentChoice } from "@saarthi/core/domain/consent";

/** An adult patient who heard the notice and agreed to treatment records, but not to WhatsApp. */
export const agreed = (changes: Partial<ConsentChoice> = {}): ConsentChoice => ({
  treatment: true, whatsapp: false, noticeVersion: NOTICE_VERSION, noticeLanguage: "Hindi",
  givenBy: "PATIENT", guardianName: "", guardianRelation: "", ...changes,
});
