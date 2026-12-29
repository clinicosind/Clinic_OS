import type { Patient } from "../types.ts";

/** Change this date whenever the words of NOTICE change. Patients are then asked again. */
export const NOTICE_VERSION = "2026-12-29.2";

/** What the patient is told before agreeing. A draft until a lawyer has checked it (TODO.md). */
export const NOTICE = {
  en: {
    title: "How this clinic uses your information",
    points: [
      "The clinic saves your name, phone number, age, allergies, appointments, treatment sessions, bills and the doctor's notes, so that it can treat you and follow up.",
      "Clinic staff can see your record. It is kept in a database in Mumbai by Saarthi, the software the clinic uses.",
      "Reminders on WhatsApp are a separate choice. You can say no and still be treated.",
      "You can ask the clinic to show, correct or delete your information, or to stop using it. Some medical records must be kept for a time by law.",
      "For a patient under 18, a parent or guardian must agree.",
      "Ask the clinic first if something is wrong. You can also complain to the Data Protection Board of India.",
    ],
  },
  hi: {
    title: "यह क्लिनिक आपकी जानकारी का उपयोग कैसे करता है",
    points: [
      "क्लिनिक आपका नाम, फ़ोन नंबर, उम्र, एलर्जी, अपॉइंटमेंट, इलाज के सेशन, बिल और डॉक्टर के नोट सहेजता है, ताकि आपका इलाज और फ़ॉलो-अप हो सके।",
      "क्लिनिक का स्टाफ़ आपका रिकॉर्ड देख सकता है। इसे सारथी, यानी क्लिनिक का सॉफ़्टवेयर, मुंबई के डेटाबेस में रखता है।",
      "WhatsApp पर रिमाइंडर एक अलग विकल्प है। आप मना कर सकते हैं, इलाज फिर भी होगा।",
      "आप क्लिनिक से अपनी जानकारी देखने, सुधारने, मिटाने या उसका उपयोग रोकने को कह सकते हैं। कुछ मेडिकल रिकॉर्ड क़ानून के अनुसार कुछ समय तक रखने होते हैं।",
      "18 साल से कम उम्र के मरीज़ के लिए माता-पिता या अभिभावक की सहमति ज़रूरी है।",
      "कुछ ग़लत लगे तो पहले क्लिनिक से पूछें। आप भारत के डेटा संरक्षण बोर्ड से भी शिकायत कर सकते हैं।",
    ],
  },
} as const;

export type ConsentChoice = {
  /** Keeping a record in order to treat the patient. */
  treatment: boolean;
  whatsapp: boolean;
  noticeVersion: string;
  noticeLanguage: "Hindi" | "English";
  givenBy: "PATIENT" | "GUARDIAN";
  guardianName: string;
  guardianRelation: string;
};

export const ADULT_AGE = 18;

/** What stops this agreement from being saved, or null. Withdrawing is always allowed. The database checks the same. */
export function consentProblem(choice: ConsentChoice, age: number | null): { code: string; error: string } | null {
  if (!choice.treatment) {
    return choice.whatsapp
      ? { code: "CONSENT_NEEDED", error: "WhatsApp reminders need the patient's agreement to keep a record too." }
      : null;
  }
  if (age === null) return { code: "CONSENT_AGE_NEEDED", error: "Enter the patient's age. Under 18, a parent or guardian must agree." };
  if (age < ADULT_AGE && choice.givenBy !== "GUARDIAN") {
    return { code: "CONSENT_GUARDIAN_NEEDED", error: "This patient is under 18. A parent or guardian must agree." };
  }
  if (choice.givenBy === "GUARDIAN" && (choice.guardianName.trim().length < 2 || choice.guardianRelation.trim().length < 2)) {
    return { code: "CONSENT_GUARDIAN_NEEDED", error: "Enter the parent or guardian's name and how they are related to the patient." };
  }
  return null;
}

/** A new record can't be saved without agreement to keep it. */
export function registrationConsentProblem(choice: ConsentChoice, age: number | null) {
  return choice.treatment
    ? consentProblem(choice, age)
    : { code: "CONSENT_NEEDED", error: "Read the notice to the patient first. Their record is saved only if they agree." };
}

export type ConsentStatus = "GIVEN" | "MISSING" | "WITHDRAWN" | "GUARDIAN_NEEDED" | "OLD_NOTICE";

/** Where a patient's agreement to keep their record stands now. */
export function consentStatus({ age, consent }: Pick<Patient, "age" | "consent">): ConsentStatus {
  if (!consent) return "MISSING";
  if (!consent.granted) return "WITHDRAWN";
  if (age !== null && age < ADULT_AGE && consent.givenBy !== "GUARDIAN") return "GUARDIAN_NEEDED";
  return consent.noticeVersion === NOTICE_VERSION ? "GIVEN" : "OLD_NOTICE";
}

export const CONSENT_STATUS_TEXT: Record<ConsentStatus, string> = {
  GIVEN: "The patient agreed to this clinic keeping their record.",
  MISSING: "No agreement is saved. Read the notice to the patient and record their answer.",
  WITHDRAWN: "The patient withdrew their agreement. Don't use this record except where the law requires it.",
  GUARDIAN_NEEDED: "This patient is under 18. A parent or guardian must agree.",
  OLD_NOTICE: "The notice has changed since the patient agreed. Read the new one and ask again.",
};
