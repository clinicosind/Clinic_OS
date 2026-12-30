# Changelog

Newest first. Headings: Added, Changed, Fixed, Removed. Rejected ideas go in `docs/decisions.md`.

Pull request links point to the old repository, [anandabhi25/Clinic_OS](https://github.com/anandabhi25/Clinic_OS), where that work happened. It is now a frozen copy.

## 2026-12-30
Clinics of any kind need the migration `202612300001_any_specialty.sql`, run before that release. The older app keeps working after it.

### Added
- Clinics of any kind. A doctor's specialty is typed, with suggestions, or left empty. Before, only skin and bone doctors could be added.
- The calculator on `/for-clinics` also says how much is missed every day.

### Changed
- The website and clinic app load their own fonts, Inter and Noto Sans Devanagari. Before, most computers showed Arial.
- Larger headings, more space and rounder cards. The colours are the same.
- Screens, lists, windows and buttons move smoothly, and totals count up. All of it stops for people who ask their device for less motion.
- Forms in pop-up windows have more space between the fields.
- Patients are no longer asked for a specialty, and a visit note takes it from the booking.
- The calendar filters by doctor and gives each of up to five doctors a colour.
- The website speaks to clinics of any kind with one to five doctors. It says Saarthi can't run a ward, keep scans or draw tooth and growth charts.

### Fixed
- On the home page, pressing two buttons quickly in "Try closing a day" could lose one of them.
- The WhatsApp button and "WhatsApp reminders: yes" could show for a patient added before agreements were recorded. They now need a saved agreement.
- Follow-ups and Approvals scrolled sideways on a phone. The filter buttons now wrap.
- The totals on My day line up on small screens, small buttons are easier to tap on a phone, and "1 patients" reads "1 patient".

## 2026-12-29
Released to the live site on 2026-12-29. The migrations `202612290001_consent_and_records.sql` and `202612290002_courses_and_bills.sql` were run on the live database just before it.

### Added
- My day, the first screen after logging in: one list of what is still open, for one doctor or the whole clinic. It holds waiting patients, bookings to approve, treatment sessions due, patients to call, visits not billed and unpaid bills.
- Bills with several lines, a discount and a UPI code that pays the clinic directly. They are simple bills, not GST tax invoices.
- Treatment courses, such as laser 3 of 6, on the patient's record.
- Printed bills, and printed prescriptions from a signed note.
- A WhatsApp button that opens a ready message on the staff member's own device, only for patients who agreed.
- `/for-clinics`, a page to show clinic owners: a calculator for what they miss, a day to try and what Saarthi can't do yet.
- An example price on `/pricing` that changes with the number of doctors. It is marked as not final.
- Patient consent on the website and phone app: a notice in Hindi and English, separate answers for keeping the record and for WhatsApp, who agreed, and a way to withdraw. Every answer is kept. Under 18, a parent or guardian must be named.
- A poster of the notice for the front desk (`/consent-poster`), with a QR code.
- Public pages: the notice for patients, and the companies we use.
- `docs/compliance/`: status against the rules, a breach runbook, retention and erasure steps, and a draft clinic agreement.

### Changed
- A family can share one phone number. The same name with the same number is still refused.
- The policy assistant is "coming soon". Its old address opens the roadmap.
- The home page leads with My day.
- `npm test` runs three test files at a time. All at once ran out of memory on a computer with 8 GB.
- The notice for patients mentions sessions and bills, so posters printed earlier must be replaced.
- The privacy policy says who is responsible for patient records, how children's details are handled, what happens after a breach and how to complain.
- Website functions run in Mumbai, so waiting list entries are handled there.
- Signed notes show the time as well as the date.

### Fixed
- My day lost visits. A visit counted as seen only when a doctor signed a note, so a clinic without typed notes was never told what it forgot to bill. Staff can now check a patient in, mark a visit seen or say the patient did not come, and undo a wrong tap.
- Visits nobody closed now stay on My day for a week, and a booking request for a later day shows at once.
- A walk-in booked without a record was never listed as unbilled. Their visit can now be tied to a record and billed.
- Reception no longer gets "Start visit", which only a doctor can use.
- The website has its own icon in the browser tab.
- The browser test of a clinic's first day looked for the old home page heading. It also makes a bill now.
- The signing time came from the doctor's device, so a note could be backdated. The database sets it now.
- The activity log took its name and time from the browser, and an entry could name someone else. The database fills them in, and entries can't be changed, or deleted for a year.
- Anyone on a clinic's staff could delete its bookings and follow-ups by calling the database directly. That is closed.

## 2026-12-28
### Added
- Animations on the landing page: a doctor who waves and blinks, a running heartbeat line, a booking being approved, and a note being signed. They can be paused, and they stay still for people who ask their device for less motion. The login page has a stethoscope, and loading screens draw a heartbeat.
- Phone app: "Edit details" on a patient, for the name, number, allergies, age and the rest. It asks before removing a recorded allergy.
- First login asks for the clinic's name and whether you are a doctor. A new clinic then shows what to do first: add a doctor, a patient, a booking. Administrators can rename the clinic.
- An owner who is a doctor can sign notes, after marking themselves as one in Doctors. Needs the migration `202612280003_owner_doctor_signing.sql`.
- A browser test of a clinic's first day (`npm run e2e`) and a manual checklist (`docs/END_TO_END_TEST.md`).
- Phone app for clinic staff (`apps/mobile`, Expo, for Android and iPhone): today's appointments and check-in, booking approvals, new bookings from free times only, patients with allergy warnings, follow-ups, and consultation notes that a doctor signs and locks. Until Clerk and Supabase keys are added it opens as a labelled Preview Sandbox with example patients. It sends no WhatsApp or SMS and says so.
- Public pages: how it works, features, pricing (no price set yet), roadmap, questions, about, contact, privacy policy and terms, all linked from a new footer. Also a "Page not found" page, `sitemap.xml` and `robots.txt`.
- The waiting list form links to the privacy policy.
- Project records: agent guide, changelog, decision log, prompt log and local check scripts.
- Landing page at `/` with a waiting list form. Android and iPhone show "Coming soon". The form stays closed until a database is connected ([#14](https://github.com/anandabhi25/Clinic_OS/pull/14), released in [#15](https://github.com/anandabhi25/Clinic_OS/pull/15)).

### Changed
- New colours on the public pages, login screens and phone app: navy, mint, cream and soft yellow, with violet buttons for logging in. They now match the clinic app.
- Example doctors, patients and staff have Indian names.
- New design for the landing page, public pages and login screens, led by a picture of a clinic day. Android says a test version is being tried; iPhone is planned.
- Public pages now describe real accounts with data saved in Mumbai, and still ask people not to enter real patients.
- The app uses plain words, no text smaller than 13px, and stronger contrast. The dashboard, statuses and main buttons are now in Hindi too.
- A new booking opens on the doctor's next free time and warns when a time is outside the shift or has passed.
- The code is split into `apps/web`, `apps/mobile` and `packages/core`, which holds the clinic rules both apps use. Website addresses are unchanged. Vercel needs Root Directory set to `apps/web`, and local website keys move to `apps/web/.env.local`.
- React 19.2.6 to 19.3.0 on the website, to match the phone app.
- The browser title no longer says "AI clinic operations", because no AI service is connected.
- The clinic app moved from `/` to `/app` ([#14](https://github.com/anandabhi25/Clinic_OS/pull/14)).
- Next.js 16.2.6 to 16.5.3, for critical security alerts ([#12](https://github.com/anandabhi25/Clinic_OS/pull/12)).
- The app now says the patient was not messaged, instead of saying a reminder was queued ([#12](https://github.com/anandabhi25/Clinic_OS/pull/12)).
- The old repository got a notice that new code is in this one ([#16](https://github.com/anandabhi25/Clinic_OS/pull/16), released in [#17](https://github.com/anandabhi25/Clinic_OS/pull/17)).

### Fixed
- A follow-up made by signing a note showed a long code instead of the patient's phone number. This also corrects follow-ups already saved.
- Follow-ups and bookings showed the number saved with them, even after the patient's number changed. Both apps now show the patient's current number.
- Editing a patient sent the whole form, so an old screen could undo a colleague's change, such as a new allergy. Only the changed fields are saved now.
- The website removed a recorded allergy without asking.
- Phone app: autocorrect could change a medicine, allergy or name while typing. It is off in every field.
- A follow-up made by signing was marked for WhatsApp even when the patient had not agreed to it.
- Every new clinic was named "Saarthi Clinic" without asking.
- An invited administrator could give themselves the Doctor role by calling the database directly. Closed by the new migration.
- The browser guessed a person's role, as administrator, until the database answered. No screen opens before the answer now.
- The WhatsApp consent box was ticked by default.
- Raw database errors were shown for a duplicate patient and for editing a signed note.
- A doctor could be removed while a booking made by someone else was still open.

Phone app, found in review before its first release:
- Changing a booking's time reset its length to the clinic's default. It now keeps its length.
- An app left open overnight kept showing yesterday's appointments.
- A slow or failed first load looked like an empty clinic. It now shows a loading screen, or the error with "Try again".
- Follow-ups made by signing a note had no "Call" button with live data.
- "Call" could dial an example patient's made-up number. Calling is off in the Preview Sandbox.

Released to `main` in [#13](https://github.com/anandabhi25/Clinic_OS/pull/13). All from [#12](https://github.com/anandabhi25/Clinic_OS/pull/12).
- A signed-in person could use someone else's staff invitation.
- Moving a booking could double-book a doctor.
- Follow-up staff could approve or reject bookings directly in the database.
- A clinic with more than 250 bookings would stop seeing new ones.
- Some allergy entries showed as "no known allergies".
- A follow-up that failed to save after signing a note was hidden.

### Removed
- The website's Preview Sandbox, role switcher and example clinic, plus the scripted Voice desk and the video panel, which were not real features.

## 2026-12-26
Released to `main` in [#11](https://github.com/anandabhi25/Clinic_OS/pull/11).

### Added
- Clerk sign-in, a hardened Supabase migration with row level security, and Preview Sandbox mode without keys ([#4](https://github.com/anandabhi25/Clinic_OS/pull/4)).
- Clash-checked calendar, approvals queue and a data store that keeps sample data apart from real data ([#5](https://github.com/anandabhi25/Clinic_OS/pull/5)).
- Consultations, patient records, follow-ups and doctor actions ([#6](https://github.com/anandabhi25/Clinic_OS/pull/6)).
- Live dashboard figures, alerts, audit log, help, mobile menu and a link to the policy assistant ([#7](https://github.com/anandabhi25/Clinic_OS/pull/7)).

### Changed
- The ClinicOS app was unpacked from a zip file into source; the policy assistant moved to `/policy-assistant.html` ([#3](https://github.com/anandabhi25/Clinic_OS/pull/3)).

### Fixed
- Calendar alignment and overlapping cards, form inputs and mobile alerts ([#8](https://github.com/anandabhi25/Clinic_OS/pull/8)).
- Follow-ups layout on narrower screens and the alerts popover on phones ([#9](https://github.com/anandabhi25/Clinic_OS/pull/9)).
- 12 bugs from break-testing; security and sign-in documents updated ([#10](https://github.com/anandabhi25/Clinic_OS/pull/10)).

### Removed
- The public zip file, a duplicate HTML file, unused starter code and a hardcoded Supabase address and key ([#3](https://github.com/anandabhi25/Clinic_OS/pull/3)).

## 2026-12-23
### Added
- Client requirements, architecture plan, dashboard and integration documents, and a longer README ([commit 56b251b](https://github.com/anandabhi25/Clinic_OS/commit/56b251bfd227c624ac487750c92df50f8803f2d1)).

## 2026-12-09
### Added
- Standalone policy and compliance assistant with synthetic sample data ([#1](https://github.com/anandabhi25/Clinic_OS/pull/1)).
- A second copy of the same page under another file name ([#2](https://github.com/anandabhi25/Clinic_OS/pull/2)).

## 2026-08-21
### Added
- Repository created, and the app uploaded as a zip file ([commit 7c183e7](https://github.com/anandabhi25/Clinic_OS/commit/7c183e77d51ff463de26d46fe95b190ce5c31726)).
