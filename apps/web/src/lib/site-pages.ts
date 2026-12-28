/** Text of the public pages. Claim only what the app does today; anything else belongs on the roadmap. */

export const CONTACT_EMAIL = "clinicosind@gmail.com";

/** The Android download. Put the link here to turn "Coming soon" into a download button. */
export const ANDROID_APP_URL: string | null = null;

const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE_URL = productionHost ? `https://${productionHost}` : "http://localhost:3000";

export type SiteLink = { label: string; href: string };
export type SiteSection = { heading: string; text?: string[]; list?: string[]; links?: SiteLink[] };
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

export const HEADER_LINKS: SiteLink[] = [
  { label: "Product", href: "/product" },
  { label: "Features", href: "/features" },
  { label: "Pricing", href: "/pricing" },
  { label: "Contact", href: "/contact" },
];

export const FOOTER_LINKS: { heading: string; links: SiteLink[] }[] = [
  { heading: "Product", links: [
    { label: "How it works", href: "/product" },
    { label: "Features", href: "/features" },
    { label: "Pricing", href: "/pricing" },
    { label: "Roadmap", href: "/roadmap" },
  ] },
  { heading: "Help", links: [
    { label: "Questions", href: "/faq" },
    { label: "Contact us", href: "/contact" },
    { label: "Policy assistant", href: "/policy-assistant.html" },
  ] },
  { heading: "Saarthi", links: [
    { label: "About us", href: "/about" },
    { label: "Privacy policy", href: "/privacy" },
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
      { heading: "The follow-up is set", text: ["Signing a note can create the next follow-up. It stays on your team's list until someone marks it done."] },
      { heading: "Who it is for", text: ["Dermatology and orthopaedics clinics in India with a front desk and more than one doctor."] },
      { heading: "What it does not do", list: ["It does not diagnose, prescribe or sign anything by itself.", "It does not message patients yet. Your staff still call or write to them.", "It is not for emergencies."], links: [APP, WAITLIST] },
    ],
  },
  {
    slug: "features",
    title: "Features",
    description: "What Saarthi does today: a shared clinic calendar, booking approvals, patient records, signed visit notes, follow-ups and staff roles.",
    intro: "Everything on this page is in the web app today. What comes next is on the roadmap.",
    sections: [
      { heading: "Calendar", list: ["One lane for each doctor", "Today, tomorrow and week views", "Overlapping bookings are refused"] },
      { heading: "Approvals", list: ["One list of requests waiting for a decision", "Approve, move or reject", "Only the right staff can approve"] },
      { heading: "Patients", list: ["Search by name or phone number", "Allergies shown on the record", "Past visits in order"] },
      { heading: "Visit notes", list: ["Doctors edit until they sign", "Signed notes are locked", "Follow-ups can start from a signed note"] },
      { heading: "Follow-ups", list: ["Open and overdue tasks in one place", "Each one stays until it is finished"] },
      { heading: "Your team", list: ["Separate access for administrators, doctors, reception and follow-up staff", "Doctor shifts and leave", "A record of important changes for administrators"] },
      { heading: "English and Hindi", text: ["Switch the main screens between English and Hindi at any time."], links: [{ label: "See the roadmap", href: "/roadmap" }, APP] },
    ],
  },
  {
    slug: "pricing",
    title: "Pricing",
    description: "Saarthi has no price yet. Accounts are free while we test it, and we take no payment. Join the waiting list to hear when prices are set.",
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
      { heading: "Works today", list: ["Calendar, approvals, patients, visit notes, follow-ups and staff roles on the web", "English and Hindi", "Clinic accounts with saved data, for testing with made-up patients"] },
      { heading: "Being built", list: ["Android app: a test version exists and is being tested", "Getting accounts ready for real patients"] },
      { heading: "Planned", list: ["iPhone app", "Reminders to patients by WhatsApp and SMS", "Google Calendar connection", "Help with taking phone bookings"] },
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
      { heading: "What does it cost?", text: ["No price is set yet, and accounts are free while we test Saarthi."] },
      { heading: "Does it message my patients?", text: ["No. Saarthi doesn't send WhatsApp messages, SMS or calls yet. Your staff contact patients themselves."] },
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
    updated: UPDATED,
    sections: [
      { heading: "If you join the waiting list", text: ["We save your name, phone number, email, city or region, PIN code, the best time to contact you, and when you signed up.", "We use these only to contact you about Saarthi. We don't sell them."] },
      { heading: "If you have an account", text: ["We keep your name, email, clinic and role, and a record of important changes made in the clinic's account.", "If you use Research papers, we keep the papers you asked for and where you stopped reading. Other people in your clinic can't see these. To find a paper you asked for, we send your words to PubMed Central, so don't write anything about a patient there.", "Patient records belong to the clinic that enters them. The clinic decides what to record, and we store it for the clinic. Patients should ask their clinic first.", "Accounts are still for testing. Please don't enter real patients until we say Saarthi is ready for them."] },
      { heading: "Companies that handle data for us", list: ["Supabase: our database, in Mumbai, India", "Clerk: accounts and signing in", "Vercel: runs the website, and sees technical details such as your IP address", "Google: email sent to us, Google sign-in if you choose it, and the fonts on the Policy assistant page"], },
      { heading: "Outside India", text: ["Some of these companies may handle data outside India."] },
      { heading: "Cookies and browser storage", text: ["We don't use advertising or analytics cookies. Signing in uses cookies that keep you signed in. Your browser also remembers your language."] },
      { heading: "How long we keep it", text: ["Waiting list details stay until you ask us to delete them, or until we no longer need the list. Account and clinic details stay until you ask us to delete them."] },
      { heading: "Your choices", text: ["Write to us to see, correct or delete your details, to withdraw your consent, or to complain about how we handled them."], links: [EMAIL] },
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
];
