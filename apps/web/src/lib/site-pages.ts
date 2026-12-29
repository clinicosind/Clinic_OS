/** Text of the public pages. Claim only what the app does today; anything else belongs on the roadmap. */

import { NOTICE, NOTICE_VERSION } from "@saarthi/core/domain/consent";

export const CONTACT_EMAIL = "clinicosind@gmail.com";

/** The person who answers complaints about personal data. Put a real, agreed name here before real patients. */
export const GRIEVANCE_OFFICER: string | null = null;

/** Printed on the front desk poster as a QR code. If the address changes, make the QR again: docs/compliance/README.md. */
export const PATIENT_NOTICE_URL = "https://saarthi-clinic-os.vercel.app/patient-notice";

/** The Android download. Put the link here to turn "Coming soon" into a download button. */
export const ANDROID_APP_URL: string | null = null;

const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE_URL = productionHost ? `https://${productionHost}` : "http://localhost:3000";

export type SiteLink = { label: string; href: string };
export type SiteSection = { heading: string; lang?: "hi"; text?: string[]; list?: string[]; links?: SiteLink[] };
export type SitePage = {
  slug: string;
  title: string;
  description: string;
  intro: string;
  updated?: string;
  sections: SiteSection[];
};

const WAITLIST: SiteLink = { label: "Join the waiting list", href: "/#waitlist" };
const APP: SiteLink = { label: "Log in or create an account", href: "/app" };
const EMAIL: SiteLink = { label: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` };
const UPDATED = "2026-12-28";
const PRIVACY_UPDATED = "2026-12-29";

export const HEADER_LINKS: SiteLink[] = [
  { label: "For clinics", href: "/for-clinics" },
  { label: "Features", href: "/features" },
  { label: "Pricing", href: "/pricing" },
  { label: "Contact", href: "/contact" },
];

export const FOOTER_LINKS: { heading: string; links: SiteLink[] }[] = [
  { heading: "Product", links: [
    { label: "For clinic owners", href: "/for-clinics" },
    { label: "How it works", href: "/product" },
    { label: "Features", href: "/features" },
    { label: "Pricing", href: "/pricing" },
    { label: "Roadmap", href: "/roadmap" },
  ] },
  { heading: "Help", links: [
    { label: "Questions", href: "/faq" },
    { label: "Contact us", href: "/contact" },
  ] },
  { heading: "Saarthi", links: [
    { label: "About us", href: "/about" },
    { label: "Privacy policy", href: "/privacy" },
    { label: "Notice for patients", href: "/patient-notice" },
    { label: "Companies we use", href: "/companies-we-use" },
    { label: "Terms of use", href: "/terms" },
  ] },
];

export const SITE_PAGES: SitePage[] = [
  {
    slug: "product",
    title: "How Saarthi works",
    description: "How a clinic's day runs in Saarthi: a booking request, staff approval, the visit, a signed note and the next follow-up.",
    intro: "Saarthi follows a patient visit from the booking request to the next follow-up, so your front desk and doctors look at the same day.",
    sections: [
      { heading: "A request comes in", text: ["Your staff add the patient, the doctor and a time. Saarthi refuses a slot that overlaps another booking for the same doctor."] },
      { heading: "Your staff approve it", text: ["New requests wait in one list. Nothing is confirmed until someone at the clinic says yes."] },
      { heading: "The doctor sees the patient", text: ["The doctor writes the visit note, corrects it and signs it. A signed note is locked."] },
      { heading: "The visit is billed", text: ["A visit that was seen but not billed stays on My day for a week. The bill shows a UPI code that pays the clinic directly."] },
      { heading: "The follow-up is set", text: ["Signing a note can create the next follow-up. It stays on your team's list until someone marks it done."] },
      { heading: "Who it is for", text: ["Dermatology and orthopaedics clinics in India with a front desk and more than one doctor."] },
      { heading: "What it does not do", list: ["It does not diagnose, prescribe or sign anything by itself.", "It does not message patients by itself. Your staff check and send each message.", "It is not for emergencies."], links: [APP, WAITLIST] },
    ],
  },
  {
    slug: "features",
    title: "Features",
    description: "What Saarthi does today: a list of what is still open, calendar, bills, treatment courses, patient records, signed notes and follow-ups.",
    intro: "Everything on this page is in the web app today. What comes next is on the roadmap.",
    sections: [
      { heading: "My day", list: ["One list of what is still open: visits not billed, unpaid bills, sessions due and patients to call", "Each person sees their own kind of work first", "Look at one doctor or the whole clinic, on any day"] },
      { heading: "Bills", list: ["Several treatments on one bill, with a discount", "A UPI code that pays the clinic directly", "Cash, UPI or card, and what is still owed", "Simple bills only, not GST tax invoices"] },
      { heading: "Treatment courses", list: ["Count sessions, such as laser 3 of 6", "A patient who is late for the next session shows on My day", "A wrong tap can be undone"] },
      { heading: "Calendar", list: ["One lane for each doctor", "Today, tomorrow and week views", "Overlapping bookings are refused"] },
      { heading: "Approvals", list: ["One list of requests waiting for a decision", "Approve, move or reject", "Only the right staff can approve"] },
      { heading: "Patients", list: ["Search by name or phone number", "Allergies shown on the record", "Past visits in order", "A family can share one phone number"] },
      { heading: "Visit notes", list: ["Doctors edit until they sign", "Signed notes are locked", "Print a prescription from a signed note", "Follow-ups can start from a signed note"] },
      { heading: "Follow-ups", list: ["Open and overdue tasks in one place", "Each one stays until it is finished", "Open WhatsApp with a message ready, for patients who agreed. Your staff send it from their own phone."] },
      { heading: "Your team", list: ["Separate access for administrators, doctors, reception and follow-up staff", "Doctor shifts and leave", "A record of important changes for administrators"] },
      { heading: "English and Hindi", text: ["Switch the main screens between English and Hindi at any time."], links: [{ label: "See the roadmap", href: "/roadmap" }, APP] },
    ],
  },
  {
    slug: "pricing",
    title: "Pricing",
    description: "Saarthi has no final price yet. Try an example price for your number of doctors. Accounts are free while we test it, and we take no payment.",
    intro: "Prices are not set yet. Accounts are free while we test Saarthi, and we don't take any payment.",
    sections: [
      { heading: "What you can do now", list: ["Create an account and try every screen with made-up patients", "Join the waiting list to hear when it is ready for real ones"], links: [APP, WAITLIST] },
      { heading: "When prices are set", text: ["They will be shown on this page, with what is included and how to cancel, before we ask any clinic to pay."] },
      { heading: "Tell us what would work", text: ["If you run a clinic, write and tell us how many doctors and staff you have."], links: [EMAIL] },
    ],
  },
  {
    slug: "roadmap",
    title: "Roadmap",
    description: "What works in Saarthi today, what is being built now and what is planned next, including the Android and iPhone apps.",
    intro: "What works, what we are building and what comes later. We don't give dates, because plans change.",
    updated: UPDATED,
    sections: [
      { heading: "Works today", list: ["My day, bills with a UPI code, treatment courses and printed prescriptions on the web", "Calendar, approvals, patients, visit notes, follow-ups and staff roles on the web", "English and Hindi", "Clinic accounts with saved data, for testing with made-up patients"] },
      { heading: "Being built", list: ["Android app: a test version exists and is being tested", "Getting accounts ready for real patients", "Policy assistant: answers staff questions from the clinic handbook. Coming soon."] },
      { heading: "Planned", list: ["iPhone app", "Before and after photos, with the patient's consent", "GST tax invoices", "A full export of the clinic's data", "Automatic reminders by WhatsApp and SMS", "Google Calendar connection", "Help with taking phone bookings"] },
      { heading: "Ask for something", text: ["Tell us what your clinic needs most."], links: [EMAIL] },
    ],
  },
  {
    slug: "faq",
    title: "Questions and answers",
    description: "Short answers about Saarthi: who it is for, what it costs, whether it messages patients, where data is kept and which phones it supports.",
    intro: "Short answers to what clinics ask first.",
    sections: [
      { heading: "Can I use it in my clinic now?", text: ["Not with real patients yet. You can create an account and try it with made-up patients. Join the waiting list to hear when it is ready."] },
      { heading: "What does it cost?", text: ["No final price is set yet, and accounts are free while we test Saarthi. The pricing page shows an example."] },
      { heading: "Does it message my patients?", text: ["Not by itself. For patients who agreed, a button opens WhatsApp on your own phone or computer with a message ready. Your staff check it and send it."] },
      { heading: "Does it take payments?", text: ["No. The bill shows a UPI code, and the patient pays the clinic directly. Saarthi can't see whether the money arrived, so your staff check and mark the bill paid."] },
      { heading: "Does it make medical decisions?", text: ["No. Your staff approve bookings, and doctors write and sign their own notes."] },
      { heading: "Is there a phone app?", text: ["Not to download yet. A test version for Android is being tested, and an iPhone app is planned. The website works in a phone browser."] },
      { heading: "Where is my data kept?", text: ["In our database in Mumbai, both for clinic accounts and the waiting list. Other clinics can't open your records."], links: [{ label: "Read the privacy policy", href: "/privacy" }] },
    ],
  },
  {
    slug: "about",
    title: "About us",
    description: "Saarthi is an early product for dermatology and orthopaedics clinics in India. Why we are building it and the rules we build it by.",
    intro: "Saarthi is an early product for dermatology and orthopaedics clinics in India.",
    sections: [
      { heading: "Why we are building it", text: ["A busy clinic runs on phone calls, paper registers, WhatsApp chats and each doctor's own diary. Requests get missed, two patients get the same slot, and follow-ups are forgotten.", "We want the whole clinic to work from one calendar."] },
      { heading: "How we build it", list: ["People decide. Staff approve bookings and doctors sign notes.", "We say what works and what doesn't.", "English and Hindi from the start."] },
      { heading: "Where we are", text: ["You can create an account on the web and test it with made-up patients. An Android app is being tested. Neither is ready for real patients."], links: [{ label: "See the roadmap", href: "/roadmap" }, { label: "Contact us", href: "/contact" }] },
    ],
  },
  {
    slug: "contact",
    title: "Contact us",
    description: "Write to the Saarthi team about using it in your clinic, a problem with the website, or the personal details we hold about you.",
    intro: "Email is the best way to reach us.",
    sections: [
      { heading: "Email", text: ["For questions, problems, ideas or privacy requests:"], links: [EMAIL] },
      { heading: "Interested for your clinic?", text: ["Leave your details and the best time to contact you."], links: [WAITLIST] },
      { heading: "Please don't send", text: ["Patient names, reports or photos. We don't need them to help you.", "We can't give medical advice. In an emergency, call 112 or go to the nearest hospital."] },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy policy",
    description: "What Saarthi Clinic OS collects, why, where it is stored, which companies handle it and how to have your details corrected or deleted.",
    intro: "What we collect, why, where it is kept and how to have it removed.",
    updated: PRIVACY_UPDATED,
    sections: [
      { heading: "If you join the waiting list", text: ["We save your name, phone number, email, city or region, PIN code, the best time to contact you, and when you signed up.", "We use these only to contact you about Saarthi. We don't sell them."] },
      { heading: "If you have an account", text: ["We keep your name, email, clinic and role, and a record of important changes made in the clinic's account.", "Patient records belong to the clinic that enters them. The clinic decides what to record, and we store it for the clinic. This includes bills, how each was paid and treatment sessions. Patients should ask their clinic first.", "We also keep the clinic's address, phone number and UPI ID, to print on its bills. We don't handle payments or see bank or card details.", "If a patient agreed to WhatsApp, the clinic's staff can open a message to them in the clinic's own WhatsApp.", "If you use Research papers, we keep the papers you asked for and where you stopped reading. Other people in your clinic can't see these. To find a paper you asked for, we send your words to PubMed Central, so don't write anything about a patient there.", "Accounts are still for testing. Please don't enter real patients until we say Saarthi is ready for them."] },
      { heading: "Who is responsible for patient records", text: ["The clinic decides why and how its patients' details are used. We store and process them only for the clinic. In India's data protection law, the clinic is the data fiduciary and Saarthi is its data processor.", "For the waiting list and for staff accounts, we are responsible ourselves."], links: [{ label: "Read the notice for patients", href: "/patient-notice" }] },
      { heading: "Children", text: ["For a patient under 18, the clinic records the parent or guardian who agreed. We don't track children or show them advertising."] },
      { heading: "Companies that handle data for us", text: ["Patient records are kept in our database in Mumbai. Some other companies we use may handle account and website details outside India."], links: [{ label: "See the full list", href: "/companies-we-use" }] },
      { heading: "How we protect it", list: ["Connections to the website and database are encrypted, and our database provider encrypts what it stores", "Each clinic can open only its own records", "Signed notes can't be changed, and important actions are kept in a log for at least one year"] },
      { heading: "If something goes wrong", text: ["If personal details are lost, changed or seen by someone who shouldn't have, we will tell the clinics or people affected and the authorities, as the law requires."] },
      { heading: "Cookies and browser storage", text: ["We don't use advertising or analytics cookies. Signing in uses cookies that keep you signed in. Your browser also remembers your language and whose day you last looked at."] },
      { heading: "How long we keep it", text: ["Waiting list details stay until you ask us to delete them, or until we no longer need the list. Account and clinic details stay until you ask us to delete them."] },
      { heading: "Your choices", text: ["Write to us to see, correct or delete your details, or to withdraw your consent. Patients should ask their clinic first."], links: [EMAIL] },
      { heading: "Complaints", text: [
        GRIEVANCE_OFFICER
          ? `${GRIEVANCE_OFFICER} answers complaints about personal details. Write to the address below.`
          : "Write to the address below. We will name the person who answers complaints here before any clinic stores real patients.",
        "We will answer within 90 days. If you are not satisfied, you can complain to the Data Protection Board of India.",
      ], links: [EMAIL] },
      { heading: "Changes", text: ["If this policy changes, we will change the date at the top of this page."] },
    ],
  },
  {
    slug: "terms",
    title: "Terms of use",
    description: "The rules for using the Saarthi Clinic OS website and accounts: what you may do, what isn't allowed and what we don't promise.",
    intro: "By using this website or an account, you agree to these terms.",
    updated: UPDATED,
    sections: [
      { heading: "This is an early product", text: ["Accounts are for trying Saarthi. Features may change, stop working or be removed, and saved data could be lost."] },
      { heading: "No real patients yet", text: ["Don't enter real patient details. What you enter is saved in our database, but accounts are only for testing until we say Saarthi is ready."] },
      { heading: "Not medical advice", text: ["Saarthi helps with clinic paperwork. It doesn't diagnose or treat anyone, and it isn't for emergencies. Doctors and clinics stay responsible for their patients' care."] },
      { heading: "What isn't allowed", list: ["Trying to reach other people's data or break the service", "Adding someone to the waiting list without their permission", "Using Saarthi for anything illegal"] },
      { heading: "Accounts", text: ["Keep your sign-in details private and give correct information. We may close an account that breaks these terms."] },
      { heading: "Payment", text: ["Saarthi is free today. If that changes, we will show the price and the refund terms before you pay."] },
      { heading: "Law", text: ["Indian law applies to these terms."] },
      { heading: "Questions", text: ["Write to us if anything here is unclear."], links: [EMAIL] },
    ],
  },
  {
    slug: "patient-notice",
    title: "Notice for patients",
    description: "What a clinic using Saarthi tells its patients in Hindi and English: what is saved, why, who sees it and how to say no or complain.",
    intro: "If your clinic uses Saarthi, this is what its staff tell you before saving your record.",
    updated: NOTICE_VERSION,
    sections: [
      { heading: NOTICE.hi.title, lang: "hi", list: [...NOTICE.hi.points] },
      { heading: NOTICE.en.title, list: [...NOTICE.en.points] },
      { heading: "Today", text: ["Saarthi is still being tested with made-up patients. It sends no messages by itself."], links: [{ label: "Privacy policy", href: "/privacy" }] },
    ],
  },
  {
    slug: "companies-we-use",
    title: "Companies we use",
    description: "Every company that handles data for Saarthi Clinic OS, what each one does, what it can see and where. No AI company gets patient records.",
    intro: "These companies handle data for us. We will change this page before we add another.",
    updated: PRIVACY_UPDATED,
    sections: [
      { heading: "Supabase", list: ["Our database: patient records, staff names and roles, and the waiting list", "Kept in Mumbai, India"] },
      { heading: "Clerk", list: ["Staff accounts and signing in: name, email or phone number, and sign-in history", "No patient records", "May handle data outside India"] },
      { heading: "Vercel", list: ["Runs the website and passes waiting list entries to our database", "Sees technical details such as your IP address", "Patient records go straight from the clinic's browser to the database, not through Vercel", "May handle data outside India"] },
      { heading: "Google", list: ["Email sent to us, and Google sign-in for staff who choose it", "May handle data outside India"] },
      { heading: "WhatsApp (Meta)", list: ["Used only when a clinic's staff press the WhatsApp button for a patient who agreed", "Gets the patient's phone number, the clinic's name and a short message with no treatment or illness in it", "Staff send it from the clinic's own WhatsApp account", "May handle data outside India"] },
      { heading: "PubMed Central (US National Library of Medicine)", list: ["When staff ask for a research paper, we search for it here with the words they typed", "Not told who asked or which clinic they work in", "Handles data outside India"] },
      { heading: "Anthropic (Claude AI)", list: ["Shortens published research papers for the Research papers page", "Gets only the text of the published paper: no patient, staff or clinic details, and not the words staff typed", "Handles data outside India"] },
      { heading: "Not used today", text: ["No SMS, voice, video or payment company receives anything from Saarthi, and no AI company receives patient, staff or clinic details. A UPI code is drawn on the clinic's own screen."], links: [{ label: "Privacy policy", href: "/privacy" }] },
    ],
  },
];
