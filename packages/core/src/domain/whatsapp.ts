import type { Patient } from "../types.ts";

/**
 * Opens WhatsApp on the staff member's own device with a message to check and send. Null unless a saved agreement says yes:
 * patients added before agreements were recorded can still carry an old WhatsApp setting.
 * The message never names a treatment or illness, because other people may see the patient's phone.
 */
export function whatsappLink(patient: Pick<Patient, "phoneE164" | "whatsappConsent" | "consent" | "preferredLanguage">, clinicName: string): string | null {
  const number = patient.phoneE164.replace(/\D/g, "");
  if (!patient.consent?.granted || !patient.whatsappConsent || number.length < 10) return null;
  const text = patient.preferredLanguage === "English"
    ? `Hello from ${clinicName}. Your next visit is due. Please reply with a day and time that suits you.`
    : `नमस्ते, ${clinicName} से। आपकी अगली विज़िट का समय हो गया है। कृपया अपनी सुविधा का दिन और समय बताएँ।`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
