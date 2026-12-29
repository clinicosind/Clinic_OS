"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";

export type Lang = "en" | "hi";

const STORAGE_KEY = "saarthi.lang";

// Curated EN -> HI dictionary for clinic staff UI chrome (navigation, panel
// headings, buttons, table headers, status labels). Strings without an entry
// fall back to English automatically, so partial coverage never breaks the
// app -- it just leaves that string untranslated until someone adds it here.
const dictionary: Record<string, string> = {
  // Navigation
  "Command centre": "कमांड सेंटर",
  "Approvals": "स्वीकृतियाँ",
  "Clinic calendar": "क्लिनिक कैलेंडर",
  "Consultations": "परामर्श",
  "Patients": "मरीज़",
  "Follow-ups": "फ़ॉलो-अप",
  "Doctors": "डॉक्टर",
  "WORKSPACE": "वर्कस्पेस",
  "Need help?": "मदद चाहिए?",
  "Saarthi Clinic": "सारथी क्लिनिक",

  "Who can do what": "कौन क्या कर सकता है",

  // First steps in a new clinic
  "Set up your clinic": "अपना क्लिनिक तैयार करें",
  "Add a doctor": "डॉक्टर जोड़ें",
  "Add a patient": "मरीज़ जोड़ें",
  "Make a booking": "बुकिंग करें",

  // Command centre
  "Waiting for approval": "स्वीकृति की प्रतीक्षा में",
  "Nothing is waiting for a decision.": "कोई निर्णय बाकी नहीं है।",
  "Today’s patient flow": "आज का मरीज़ प्रवाह",
  "Open calendar →": "कैलेंडर खोलें →",
  "LIVE OPERATIONS": "लाइव संचालन",
  "CARE TEAM": "देखभाल टीम",
  "Doctor status": "डॉक्टर की स्थिति",
  "Manage team →": "टीम प्रबंधित करें →",
  "Appointments today": "आज की अपॉइंटमेंट",

  // Approvals / bookings
  "ACTION QUEUE": "कार्रवाई सूची",
  "Needs review": "समीक्षा आवश्यक",
  "Approved": "स्वीकृत",
  "Rejected": "अस्वीकृत",
  "Reject": "अस्वीकार करें",
  "No bookings in this state.": "इस स्थिति में कोई बुकिंग नहीं।",

  // Doctors
  "Doctor management": "डॉक्टर प्रबंधन",
  "+ Add doctor": "+ डॉक्टर जोड़ें",
  "Doctor name": "डॉक्टर का नाम",
  "Specialty": "विशेषज्ञता",
  "Shift": "शिफ़्ट",
  "Cancel": "रद्द करें",
  "Save doctor": "डॉक्टर सहेजें",
  "Today’s shift": "आज की शिफ़्ट",
  "Appointments": "अपॉइंटमेंट",
  "Remove": "हटाएँ",
  "On time": "समय पर",
  "Running late": "देर से",
  "On leave": "छुट्टी पर",
  "ON LEAVE": "छुट्टी पर",
  "Dermatology": "त्वचा रोग",
  "Orthopaedics": "अस्थि रोग",
  "Shared clinic calendar · Asia/Kolkata": "साझा क्लिनिक कैलेंडर · एशिया/कोलकाता",

  // Patients
  "Register patient": "मरीज़ पंजीकृत करें",
  "Full name": "पूरा नाम",
  "Age": "उम्र",
  "Age / sex": "उम्र / लिंग",
  "Sex": "लिंग",
  "Male": "पुरुष",
  "Female": "महिला",
  "Other": "अन्य",
  "Prefer not to say": "बताना नहीं चाहते",
  "Mobile number": "मोबाइल नंबर",
  "No number saved": "नंबर सेव नहीं है",
  "Preferred language": "पसंदीदा भाषा",
  "Primary specialty": "मुख्य विशेषज्ञता",
  // Consent
  "Print this as a poster": "इसे पोस्टर के रूप में प्रिंट करें",
  "Notice read in": "सूचना किस भाषा में पढ़ी गई",
  "Who agreed": "सहमति किसने दी",
  "The patient": "मरीज़",
  "Parent or guardian": "माता-पिता या अभिभावक",
  "Parent or guardian’s name": "माता-पिता या अभिभावक का नाम",
  "Relation to the patient": "मरीज़ से रिश्ता",
  "They heard the notice and agree to the clinic keeping this record": "उन्होंने सूचना सुनी और क्लिनिक द्वारा यह रिकॉर्ड रखने पर सहमत हैं",
  "They also agree to get reminders on WhatsApp": "वे WhatsApp पर रिमाइंडर पाने के लिए भी सहमत हैं",
  "PATIENT’S AGREEMENT": "मरीज़ की सहमति",
  "WhatsApp reminders: yes": "WhatsApp रिमाइंडर: हाँ",
  "WhatsApp reminders: no": "WhatsApp रिमाइंडर: नहीं",
  "Save the answer": "जवाब सहेजें",
  "Record a new answer": "नया जवाब दर्ज करें",
  "Patient withdraws": "मरीज़ सहमति वापस लेते हैं",
  "The patient agreed to this clinic keeping their record.": "मरीज़ ने क्लिनिक को रिकॉर्ड रखने की सहमति दी है।",
  "No agreement is saved. Read the notice to the patient and record their answer.": "कोई सहमति दर्ज नहीं है। मरीज़ को सूचना पढ़कर सुनाएँ और उनका जवाब दर्ज करें।",
  "The patient withdrew their agreement. Don't use this record except where the law requires it.": "मरीज़ ने सहमति वापस ले ली है। क़ानूनी ज़रूरत के अलावा इस रिकॉर्ड का उपयोग न करें।",
  "This patient is under 18. A parent or guardian must agree.": "मरीज़ की उम्र 18 साल से कम है। माता-पिता या अभिभावक की सहमति ज़रूरी है।",
  "The notice has changed since the patient agreed. Read the new one and ask again.": "मरीज़ की सहमति के बाद सूचना बदल गई है। नई सूचना पढ़कर फिर पूछें।",

  "Known allergies": "ज्ञात एलर्जी",
  "Allergies": "एलर्जी",
  "Save patient record": "मरीज़ रिकॉर्ड सहेजें",
  "Last visit": "अंतिम मुलाक़ात",
  "Open longitudinal record": "पूरा रिकॉर्ड खोलें",
  "No matching patient records.": "कोई मिलान मरीज़ रिकॉर्ड नहीं।",
  "Language": "भाषा",
  "Hindi": "हिंदी",
  "English": "अंग्रेज़ी",

  // Consultations
  "NEW CLINICAL RECORD": "नया क्लिनिकल रिकॉर्ड",
  "Chief complaint & history": "मुख्य शिकायत और इतिहास",
  "Working diagnosis": "कार्यरत निदान",
  "Visit summary": "मुलाक़ात सारांश",
  "Save draft": "ड्राफ़्ट सहेजें",
  "Return to review": "समीक्षा पर लौटें",

  // Follow-ups
  "Patient follow-ups": "मरीज़ फ़ॉलो-अप",
  "Care task": "देखभाल कार्य",
  "Due today": "आज देय",
  "Overdue": "अतिदेय",
  "Channel": "चैनल",
  "Status": "स्थिति",
  "Follow-up": "फ़ॉलो-अप",
  "Follow-up pulse": "फ़ॉलो-अप पल्स",
  "CARE CONTINUITY": "देखभाल निरंतरता",
  "View queue →": "सूची देखें →",

  "Clinical safety checkpoint": "क्लिनिकल सुरक्षा जाँच बिंदु",
  "Automation rules": "स्वचालन नियम",

  // Page titles & subtitles (Header props, translated inside <Header>)
  "Booking approvals": "बुकिंग स्वीकृतियाँ",
  "Shared clinic calendar": "साझा क्लिनिक कैलेंडर",
  "One operating calendar, with doctor-specific lanes and conflict protection.":
    "एक संचालन कैलेंडर, डॉक्टर-विशिष्ट लेन और टकराव सुरक्षा के साथ।",
  "Consultation review": "परामर्श समीक्षा",
  "Patient records": "मरीज़ रिकॉर्ड",
  "Clinic-owned patient information, available only to authenticated staff.":
    "क्लिनिक-स्वामित्व वाली मरीज़ जानकारी, केवल प्रमाणित स्टाफ़ के लिए उपलब्ध।",
  "Follow-up engine": "फ़ॉलो-अप इंजन",
  "Turn approved care plans into trackable, consent-aware patient outreach.":
    "स्वीकृत देखभाल योजनाओं को ट्रैक करने योग्य, सहमति-सजग मरीज़ संपर्क में बदलें।",
  "Add, modify or remove doctors and shifts without changing the booking workflow.":
    "बुकिंग वर्कफ़्लो बदले बिना डॉक्टर और शिफ़्ट जोड़ें, बदलें या हटाएँ।",

  // Staff invitations (Doctors view)
  "Team & invitations": "टीम और आमंत्रण",
  "Invite staff by email; they get the role you set once they sign up.":
    "स्टाफ़ को ईमेल से आमंत्रित करें; साइन अप करते ही उन्हें आपकी तय भूमिका मिल जाएगी।",
  "Email address": "ईमेल पता",
  "Role": "भूमिका",
  "Save invitation": "आमंत्रण सहेजें",
  "Saving…": "सहेजा जा रहा है…",
  "Pending invitations": "लंबित आमंत्रण",
  "No pending invitations.": "कोई लंबित आमंत्रण नहीं।",
  "Revoke": "रद्द करें",
  "Administrator": "प्रशासक",
  "Receptionist": "रिसेप्शनिस्ट",
  "Doctor": "डॉक्टर",
  "Follow-up staff": "फ़ॉलो-अप स्टाफ़",

  // Added v2 headings, subtitles & controls
  "A live view of appointments, approvals, doctors, and clinical follow-ups.":
    "अपॉइंटमेंट, स्वीकृतियों, डॉक्टरों और क्लिनिकल फ़ॉलो-अप का लाइव दृश्य।",
  "Every hold requires staff approval and clash protection before confirming.":
    "पुष्टि से पहले हर होल्ड के लिए स्टाफ़ स्वीकृति और टकराव जाँच आवश्यक है।",
  "One operating calendar with doctor lanes, Today/Tomorrow/Week views, and clash checks.":
    "डॉक्टर लेन, आज/कल/सप्ताह दृश्य और टकराव जाँच के साथ एक संचालन कैलेंडर।",
  "Editable visit summaries, dynamic prescriptions, doctor sign-off, and auto follow-ups.":
    "संपादन योग्य सारांश, प्रिस्क्रिप्शन, डॉक्टर हस्ताक्षर और स्वतः फ़ॉलो-अप।",
  "Clinic-owned directory with longitudinal visits, signed notes, and follow-ups.":
    "विज़िट इतिहास, हस्ताक्षरित नोट्स और फ़ॉलो-अप के साथ क्लिनिक मरीज़ निर्देशिका।",
  "Trackable care tasks, outreach logging, and clinic automation rules.":
    "ट्रैक करने योग्य देखभाल कार्य, संपर्क लॉग और स्वचालन नियम।",
  "Manage doctors, shifts, leave status, and administrator-only staff invitations.":
    "डॉक्टर, शिफ़्ट, अवकाश स्थिति और प्रशासक-केवल स्टाफ़ आमंत्रण प्रबंधित करें।",
  "Pending approvals": "लंबित स्वीकृतियाँ",
  "Active doctors": "सक्रिय डॉक्टर",
  "Follow-ups due": "देय फ़ॉलो-अप",
  "Policy assistant": "नीति सहायक",

  // Dashboard, statuses, buttons and forms
  "confirmed": "पुष्ट",
  "checked in": "पहुँच चुके",
  "rejected": "अस्वीकृत",
  "on leave": "छुट्टी पर",
  "overdue": "अतिदेय",
  "done": "पूरे",
  "due today": "आज देय",
  "completed": "पूरे",
  "patients": "मरीज़",
  "signed notes": "हस्ताक्षरित नोट्स",
  "today": "आज",
  "Today in numbers": "आज के आँकड़े",
  "EDITING A SAVED DRAFT": "सहेजा हुआ ड्राफ़्ट",
  "Review queue": "समीक्षा सूची",
  "All scheduled": "सभी उपलब्ध",
  "+ New booking": "+ नई बुकिंग",
  "Needs reassign": "दूसरा डॉक्टर चुनें",
  "Needs approval": "स्वीकृति चाहिए",
  "Completed": "पूरा",
  "Checked in": "पहुँच चुके",
  "Confirmed": "पुष्ट",
  "No appointments today yet. Use + New booking to add the first visit.": "आज अभी कोई अपॉइंटमेंट नहीं है। पहली मुलाक़ात जोड़ने के लिए + नई बुकिंग चुनें।",
  "No doctors yet. Open Doctors to add your team.": "अभी कोई डॉक्टर नहीं है। अपनी टीम जोड़ने के लिए डॉक्टर खोलें।",
  "New patient": "नया मरीज़",
  "Procedure review": "प्रक्रिया समीक्षा",
  "Walk-in": "बिना अपॉइंटमेंट",
  "All": "सभी",
  "View calendar": "कैलेंडर देखें",
  "+ New hold request": "+ नया अनुरोध",
  "PROPOSED SLOT": "प्रस्तावित समय",
  "Approve & confirm": "स्वीकृत करें",
  "Reschedule & approve": "समय बदलें और स्वीकृत करें",
  "Confirm reject": "अस्वीकृति पक्की करें",
  "Visit completed": "मुलाक़ात पूरी",
  "Please tell the patient: Saarthi sends no messages": "कृपया मरीज़ को बताएँ: सारथी संदेश नहीं भेजता",
  "Today": "आज",
  "Tomorrow": "कल",
  "Week": "सप्ताह",
  "Waiting": "प्रतीक्षा में",
  "+ New appointment": "+ नई अपॉइंटमेंट",
  "CURRENT PATIENT": "वर्तमान मरीज़",
  "Select patient": "मरीज़ चुनें",
  "Patient": "मरीज़",
  "Linked appointment (optional)": "जुड़ी अपॉइंटमेंट (वैकल्पिक)",
  "SAVED DRAFTS & SIGNED NOTES": "ड्राफ़्ट और हस्ताक्षरित नोट्स",
  "No signed consultation notes for this patient yet.": "इस मरीज़ का अभी कोई हस्ताक्षरित नोट नहीं है।",
  "NEW CLINICAL NOTE": "नया क्लिनिकल नोट",
  "Prescription": "प्रिस्क्रिप्शन",
  "+ Add medicine": "+ दवा जोड़ें",
  "Follow-up date": "फ़ॉलो-अप की तारीख",
  "Follow-up priority": "फ़ॉलो-अप प्राथमिकता",
  "Quick follow-up:": "जल्दी चुनें:",
  "None": "कोई नहीं",
  "Follow-up care reason": "फ़ॉलो-अप का कारण",
  "Routine": "सामान्य",
  "Priority": "प्राथमिकता",
  "Signed": "हस्ताक्षरित",
  "Approve, sign & schedule follow-up": "हस्ताक्षर करें और फ़ॉलो-अप तय करें",
  "Signing & locking…": "हस्ताक्षर हो रहा है…",
  "Saving draft…": "ड्राफ़्ट सहेजा जा रहा है…",
  "You can sign notes": "आप नोट पर हस्ताक्षर कर सकते हैं",
  "Signing locks this note for good. If a follow-up date is set, it also creates the follow-up.": "हस्ताक्षर के बाद यह नोट हमेशा के लिए लॉक हो जाता है। फ़ॉलो-अप की तारीख होने पर फ़ॉलो-अप भी बन जाता है।",
  "+ Register patient": "+ मरीज़ पंजीकृत करें",
  "Completion rate": "पूर्णता दर",
  "Outreach logged": "दर्ज संपर्क",
  "Upcoming": "आगामी",
  "Contacted": "संपर्क किया",
  "+ New follow-up": "+ नया फ़ॉलो-अप",
  "Saarthi sends no messages yet. Contact the patient yourself, then mark it here.": "सारथी अभी संदेश नहीं भेजता। मरीज़ से ख़ुद संपर्क करें, फिर यहाँ दर्ज करें।",
  "No follow-ups in this view. Sign a note with a follow-up date, or use + New follow-up.": "यहाँ कोई फ़ॉलो-अप नहीं है। फ़ॉलो-अप की तारीख के साथ नोट पर हस्ताक्षर करें, या + नया फ़ॉलो-अप चुनें।",
  "Actions": "कार्य",
  "Owner": "ज़िम्मेदार",
  "Your clinic": "आपका क्लिनिक",
  "Clinic name": "क्लिनिक का नाम",
  "Save name": "नाम सहेजें",
  "I am a doctor and I sign notes": "मैं डॉक्टर हूँ और नोट पर हस्ताक्षर करता/करती हूँ",
  "Only you, the owner, can choose this. It is saved in the activity record, and notes already signed don’t change.": "यह केवल आप, यानी मालिक, चुन सकते हैं। यह गतिविधि रिकॉर्ड में दर्ज होता है, और पहले से हस्ताक्षरित नोट नहीं बदलते।",
  "Clinic name saved.": "क्लिनिक का नाम सहेजा गया।",
  "You can now sign notes.": "अब आप नोट पर हस्ताक्षर कर सकते हैं।",
  "You can no longer sign notes.": "अब आप नोट पर हस्ताक्षर नहीं कर सकते।",
  "YOUR TEAM": "आपकी टीम",
  "Doctor and owner": "डॉक्टर और मालिक",
  "Early version: use made-up patients only": "शुरुआती संस्करण: केवल काल्पनिक मरीज़ों के साथ इस्तेमाल करें",
  "Sign out": "साइन आउट",
  "Patients seen": "देखे गए मरीज़",
  "Saarthi": "सारथी",
  "CLINIC OS": "क्लिनिक ओएस",
  "scheduled today": "आज तय",
  "None reported": "कोई नहीं बताई",
  "visits": "मुलाक़ातें",
  "notes": "नोट्स",
  "doctors": "डॉक्टर",
};

export function translate(text: string): string {
  return dictionary[text] ?? text;
}

type LanguageContextValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (text: string) => string;
};

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  t: (text) => text,
});

export function useLanguage() {
  return useContext(LanguageContext);
}

const listeners = new Set<() => void>();

function subscribeLang(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function getLangSnapshot(): Lang {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "hi" || stored === "en") return stored;
  } catch {
    // localStorage unavailable — default to English.
  }
  return "en";
}

function getServerLangSnapshot(): Lang {
  return "en";
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const lang = useSyncExternalStore(
    subscribeLang,
    getLangSnapshot,
    getServerLangSnapshot,
  );

  const setLang = useCallback((next: Lang) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore persistence failure
    }
    listeners.forEach((listener) => listener());
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      t: (text: string) => (lang === "hi" ? translate(text) : text),
    }),
    [lang, setLang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/** Renders a static UI string, translated when Hindi is active. */
export function T({ children }: { children: string }) {
  const { t } = useLanguage();
  return <>{t(children)}</>;
}

export function LanguageToggle() {
  const { lang, setLang } = useLanguage();
  return (
    <div className="lang-toggle" role="group" aria-label="Language">
      <button
        type="button"
        className={lang === "en" ? "active" : ""}
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
      >
        EN
      </button>
      <button
        type="button"
        className={lang === "hi" ? "active" : ""}
        onClick={() => setLang("hi")}
        aria-pressed={lang === "hi"}
      >
        हि
      </button>
    </div>
  );
}
