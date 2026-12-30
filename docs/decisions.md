# Decisions

Append-only, newest first. Features added, changed, rejected or removed, pivots and design choices. Read this before proposing a feature. To reverse a decision, add a new entry; don't edit the old one.

Entries up to 2026-12-28 were written afterwards from pull requests and commits. Pull request links point to the old repository.

## 2026-12-30: Smoother screens with plain CSS and our own fonts
- **Status:** changed
- **Context:** The owner asked for a cleaner, more fluid website in the same colours. The site named the Inter font but never loaded it.
- **Options considered:** An animation library; React's experimental view transitions; plain CSS.
- **Decision:** Plain CSS for movement, one small component for counting numbers, and fonts served from our own site.
- **Why:** Nothing extra to download or keep updated, and no visitor's browser contacts Google for fonts.
- **Revisit when:** A screen needs movement that CSS can't do, such as items gliding between lists.

## 2026-12-29: Anyone at the desk can close a visit
- **Status:** changed
- **Context:** Only a signed note finished a visit, so visits without a note were never flagged as unbilled.
- **Options considered:** Require a note for every visit; finish visits automatically when their time ends; ask a person.
- **Decision:** Once a visit's time is over, My day asks whether the patient came. "Seen" finishes it, and it can be undone until a bill or a signed note exists. "Did not come" cancels the booking.
- **Why:** Finishing visits automatically would list patients who never came as money owed.
- **Revisit when:** Clinics want to count missed appointments, which are saved as cancelled for now.

## 2026-12-29: The app opens on My day, a list of what is still open
- **Status:** added
- **Context:** Other clinic software already has a calendar, records and cheaper prices. A collaborator asked for the day to be run from the calendar.
- **Options considered:** Add AI notes, which larger rivals already include; add more dashboard figures; list every piece of open work until it is done.
- **Decision:** My day is the first screen. It is worked out from existing records, so nobody fills in a second list. The order depends on the person's role.
- **Why:** It helps on the first day, and it shows money the clinic would miss. Whether clinics will pay for it is not known: no clinic has used it.
- **Revisit when:** Three clinics have used it for two weeks.

## 2026-12-29: Simple bills, and money never passes through Saarthi
- **Status:** added
- **Context:** A visit that isn't billed can't be found without bills in the app.
- **Options considered:** A payment company; a UPI code to the clinic's own account; full GST invoices.
- **Decision:** The database adds up each bill and numbers it. The UPI code pays the clinic directly, and staff mark the bill paid. Only an administrator can cancel a bill or change the UPI ID, and both are logged. Follow-up staff can't see bills.
- **Why:** No payment licence, fee or card data. A changed UPI ID could send money to a thief, so it is restricted and logged. GST rules need an accountant first.
- **Revisit when:** A clinic needs GST invoices or automatic payment confirmation.

## 2026-12-29: A family can share a phone number
- **Status:** changed
- **Context:** One number could belong to one patient, so a parent and child couldn't both be registered.
- **Options considered:** Link family accounts; allow a shared number.
- **Decision:** The same number is allowed with a different name. The same name and number is refused.
- **Why:** It fixes the problem without a new screen, and still stops most double entries.
- **Revisit when:** Clinics report duplicate patients with names spelled differently.

## 2026-12-29: Staff send WhatsApp messages themselves
- **Status:** added
- **Context:** Reminders were asked for, but automatic ones need a Meta business account and approved messages.
- **Options considered:** Wait; connect the WhatsApp Business service; open WhatsApp with the message ready.
- **Decision:** A link opens WhatsApp on the staff member's device, only if the patient agreed. The message never names a treatment or illness.
- **Why:** It works today at no cost, and a person checks each message.
- **Revisit when:** A clinic sends more messages than its staff can handle.

## 2026-12-29: An example price, and the policy assistant is coming soon
- **Status:** changed
- **Context:** A collaborator asked for a price that can be adjusted on the page, although none is agreed, and for the policy assistant to be shown as coming soon.
- **Options considered:** Keep "no price yet"; show fixed plans; show an example that changes with the number of doctors.
- **Decision:** ₹1,999 a month for the first doctor and ₹999 for each extra one, marked as an example. The numbers are in `apps/web/src/lib/example-price.ts`. They are a guess, not based on clinic interviews. The assistant's file stays, and its address opens the roadmap.
- **Why:** A number gets a more useful reaction from a clinic owner than no number.
- **Revisit when:** The owner sets a price, or five clinic owners have reacted to it.

## 2026-12-29: A patient's record needs a recorded agreement
- **Status:** added
- **Context:** Consent was one WhatsApp tick with no history. India's data protection duties start on 13 May 2027, and clinics will ask sooner.
- **Options considered:** Keep the tick and add a date; ask in the app but not check in the database; save each answer for good and check in the database. For voice calls and AI notes: ask now; ask when they exist.
- **Decision:** The database saves a patient only together with their agreement, keeps every answer, and needs a named parent or guardian under 18. Voice calls and AI notes are not asked about yet. A missing or withdrawn agreement shows a warning but does not block care.
- **Why:** Anyone can call the database with the public key, so a check only in the app is no check. Agreement to something that doesn't exist isn't informed. A doctor must still be able to treat and write notes.
- **Revisit when:** A lawyer has reviewed the notice, or a voice, AI or messaging service is connected.

## 2026-12-29: The database, not the browser, says who did what and when
- **Status:** changed
- **Context:** The signing time and the activity log's name and time were sent by the device.
- **Options considered:** Trust the app; set them in the database.
- **Decision:** Triggers set them. Log entries can't be changed by anyone, or deleted for a year, which also stops a clinic being deleted by accident.
- **Why:** A record that can be backdated proves nothing.
- **Revisit when:** Opening a record must be logged too.

## 2026-12-28: Research papers, shortened beforehand by AI and approved by a doctor
- **Status:** added
- **Context:** Doctors have little time to read papers. The owner wants versions of 5 to 30 minutes, made in one batch and not on demand. Full plan: `docs/research-papers.md`.
- **Options considered:** Papers: everything on PubMed Central; also non-commercial licences; only CC BY and CC0. Checking: automatic checks only; a doctor's approval as well. Approval: any doctor; a list kept by hand. AI: Claude Opus 5.6; Claude Sonnet 5.6 at half the price.
- **Decision:** Agreed by the owner: only CC BY and CC0, automatic checks and then a doctor's approval, and Claude Opus 5.6. All staff can open it while it is being built, then doctors only. Added while building: only doctors on a hand-kept list can approve.
- **Why:** Other licences forbid changed versions or commercial use. Doctors may act on what they read, and a check by code can't catch every change of meaning. Papers are shared by all clinics, and anyone can open a clinic and call themselves a doctor.
- **Revisit when:** The three-paper trial shows the real cost and quality, or approving becomes the slow step.

## 2026-12-28: Navy and mint design, and Indian example names
- **Status:** changed
- **Context:** The owner prefers the colours of the earlier version of the site, wants more doctor-themed movement, and is selling to clinics in India. This replaces the teal, pink and orange palette.
- **Options considered:** Restore the old pages; keep the new pages and change the colours. For movement: a video or an animation library; plain SVG and CSS. For names: general English names; Indian names.
- **Decision:** Keep the pages and use the earlier palette. Draw the doctor in SVG and move it with CSS. Example people are called Suresh, Mahesh, Rakesh, Ramesh, Dharmesh, Dhanpal and similar. Names of people on the team are used only for example staff, never for example patients or doctors.
- **Why:** The newer pages are more accurate. SVG and CSS add no library and load at once. A real person's name should not appear next to an illness or a medical title. Tests check the palette's contrast, the pause control and the names.
- **Revisit when:** The product gets a brand guide or real photographs.

## 2026-12-28: Edits save only what changed, and numbers come from the patient
- **Status:** changed
- **Context:** The edit form saved every field, so two people with one patient open could undo each other's work, including an allergy. Bookings and follow-ups also keep their own copy of the number, which goes out of date.
- **Options considered:** Refuse a save when the record changed; lock a record while someone edits; save only the changed fields. For numbers: update every copy on each edit; read the patient's record first.
- **Decision:** Save only the fields this person changed, compared with the record as they opened it. Show the patient's current number, and use the saved copy only when no patient is linked. Both rules are in `packages/core/src/domain/patients.ts`.
- **Why:** Nobody loses work and nobody is blocked. Two people changing the same field still ends with the last one saved.
- **Revisit when:** Two people often edit the same field, or a history of each change is needed.

## 2026-12-28: Doctors and doctor-owners can sign notes
- **Status:** changed
- **Context:** A doctor who owns their clinic is its administrator, and administrators can't sign. With one account they were stuck.
- **Options considered:** Let every administrator sign; ask the owner to use a second account; let the owner mark themselves as a doctor.
- **Decision:** The project owner chose: "Doctors and doctor-owners: An owner marked as a doctor can sign too; other administrators can't." The database decides who the owner is, from the mark set when the clinic was created. Only the owner can set the doctor mark, for themselves, and each change is logged. Direct writes to memberships are closed.
- **Why:** It solves the one-person clinic without giving signing to anyone else. `clinics.created_by` is not used, because administrators can edit that table.
- **Revisit when:** Clinics need several owners, or doctor registration numbers are checked.

## 2026-12-28: The website has no sandbox
- **Status:** removed
- **Context:** Clerk and Supabase are connected, and the owner wants to test with real accounts.
- **Options considered:** Keep the sandbox beside the login; keep it only without keys; remove it.
- **Decision:** Removed from the website, with the scripted voice demo. Without keys, `/app` says login isn't set up yet. The phone app keeps its demo until its build has keys.
- **Why:** A pretend clinic with a role switch hides real problems, and a missing key could silently save data only in the browser.
- **Revisit when:** The phone build has keys; then remove its demo too.

## 2026-12-28: Times outside a shift warn, but don't block
- **Status:** added
- **Context:** A 5 pm booking was called available for a doctor working 10 am to 2 pm.
- **Options considered:** Refuse it; warn.
- **Decision:** Warn. Shifts are free text, so an unclear one gives no warning.
- **Why:** Clinics do see patients outside a shift, and a wrong shift must not stop work.
- **Revisit when:** Shifts are stored as real times for each weekday.

## 2026-12-28: The phone app starts as a labelled sandbox
- **Status:** added
- **Context:** The Clerk and Supabase keys for the phone app were not available when it was built.
- **Options considered:** Wait for the keys; ship an app that opens as a demo.
- **Decision:** Without keys the app opens a Preview Sandbox with example patients saved on the phone, and says so on every screen. Real sign-in uses Clerk's hosted page.
- **Why:** Staff can try every workflow now, and nobody can mistake it for the real clinic. With the hosted page the app never handles passwords.
- **Revisit when:** The keys are added. Keys are fixed inside each build, so that needs a new build.

## 2026-12-28: Clinic rules live once, in a shared package
- **Status:** changed
- **Context:** A phone app was added next to the website, and both need the same role, booking, allergy and note-signing rules.
- **Options considered:** Copy the rules into the phone app; keep the website at the root and import from it; npm workspaces with `packages/core`.
- **Decision:** npm workspaces. Core has no React, Next.js, Expo or environment variables, and a test checks this. React and Expo's native packages are pinned to the versions Expo names.
- **Why:** Copied rules drift apart, which is unsafe for allergies and signatures. The pins are needed because npm otherwise installs newer native packages, which broke the first Android build.
- **Revisit when:** The Expo SDK is upgraded.

## 2026-12-28: Public pages say only what is true today
- **Status:** added
- **Context:** the owner asked for the standard pages of a production website (`docs/prompts/2026-12-28_website-pages.md`). No price, legal name or team details are recorded, and messaging, voice, video and AI are placeholders.
- **Options considered:** typical marketing pages with example prices and planned features; honest pages with gaps stated.
- **Decision:** honest pages. Pricing says prices aren't set, unbuilt features are only on the roadmap, and tests check both. All text is in `src/lib/site-pages.ts`, shown by one route.
- **Why:** clinics hold health data and need to trust what they read. One text file is easy to review and change.
- **Revisit when:** prices, the legal name or new features are ready.

## 2026-12-28: Keep project records in the repo
- **Status:** changed
- **Context:** The owner asked for history and decisions to be kept (`docs/prompts/2026-12-28_project-records.md`). On 2026-12-26, [#3](https://github.com/anandabhi25/Clinic_OS/pull/3) had kept agent files out of the repo.
- **Options considered:** Keep no agent files; commit them with the changelog, this log and the prompt log.
- **Decision:** Commit them.
- **Why:** So the repo alone shows what was asked, done and decided.
- **Revisit when:** The shared rules change.

## 2026-12-28: Publish app builds as GitHub Releases in this repo
- **Status:** added (second repo rejected)
- **Context:** The phone app is in progress and its builds need a home.
- **Options considered:** A second repo for builds and releases; GitHub Releases here.
- **Decision:** Releases in this repo. None published yet.
- **Why:** Release downloads don't expire, and each stays tied to its code.
- **Revisit when:** Builds need separate access or become too large for releases.

## 2026-12-28: One Supabase backend, two front ends
- **Status:** added (in progress)
- **Context:** The owner asked for one backend with a web and an app front end (`docs/prompts/2026-12-28_project-records.md`).
- **Options considered:** Other options: reason not recorded.
- **Decision:** The Next.js website and one Expo app for Android and iOS, both on the same Supabase backend.
- **Why:** One backend, as the owner asked. Choice of Expo: reason not recorded.
- **Revisit when:** One front end needs something the shared backend can't give.

## 2026-12-28: Move the project to its own accounts
- **Status:** pivot
- **Context:** The project lived in a repo under another account.
- **Options considered:** Other options: reason not recorded.
- **Decision:** GitHub `clinicosind`, with its own Vercel, Supabase (Mumbai) and Clerk. The old repo stays as a frozen copy with a notice.
- **Why:** Reason not recorded.
- **Revisit when:** Ownership of the project changes.

## 2026-12-28: Landing page at `/`, clinic app at `/app`
- **Status:** changed
- **Context:** Visitors landed on the sign-in screen with no explanation of the product ([#14](https://github.com/anandabhi25/Clinic_OS/pull/14)).
- **Options considered:** Other options: reason not recorded.
- **Decision:** Landing page at `/`, app at `/app`. Website logs in; Android and iPhone say "Coming soon".
- **Why:** The page must not offer downloads that don't exist.
- **Revisit when:** The phone apps can be downloaded.

## 2026-12-28: Keep the waiting list closed until a database exists
- **Status:** added
- **Context:** The live site had no database ([#14](https://github.com/anandabhi25/Clinic_OS/pull/14)).
- **Options considered:** An open form that can't save; a closed form with a notice.
- **Decision:** Closed until Supabase is connected. Visitors can only add entries, never read or change them.
- **Why:** So nobody's details are silently lost.
- **Revisit when:** The database is connected. Add a spam limit before sharing widely (`TODO.md`).

## 2026-12-28: Say plainly that nothing is sent
- **Status:** changed
- **Context:** The app said reminders were queued, but nothing is sent ([#12](https://github.com/anandabhi25/Clinic_OS/pull/12)).
- **Options considered:** Other options: reason not recorded.
- **Decision:** The wording says the patient was not messaged.
- **Why:** The old wording was untrue.
- **Revisit when:** WhatsApp or SMS sending works.

## 2026-12-28: Match staff invitations on the token's email only
- **Status:** changed
- **Context:** A signed-in stranger could claim another person's invitation, and its role, because the email came from the browser ([#12](https://github.com/anandabhi25/Clinic_OS/pull/12)).
- **Options considered:** Other options: reason not recorded.
- **Decision:** Only the email in the sign-in token is matched. Clerk must add it to the token (`supabase/README.md`).
- **Why:** The browser's value can't be trusted.
- **Revisit when:** Sign-in moves away from Clerk or invitations stop using email.

## 2026-12-28: Stop double-booking with a database constraint
- **Status:** changed
- **Context:** Moving a booking skipped the clash check ([#12](https://github.com/anandabhi25/Clinic_OS/pull/12)).
- **Options considered:** A check only when a booking is created (the earlier approach); a constraint on the table.
- **Decision:** An exclusion constraint, which also covers moved and restored bookings.
- **Why:** The database then refuses overlaps however a booking is written.
- **Revisit when:** A doctor is meant to hold overlapping bookings.

## 2026-12-26: Keep sample data and real data in separate stores
- **Status:** added
- **Context:** Screens used hardcoded sample data, and failed saves could be hidden ([#5](https://github.com/anandabhi25/Clinic_OS/pull/5)).
- **Options considered:** Other options: reason not recorded.
- **Decision:** One repository interface with a Supabase store and a separate sandbox store. Failed writes are shown.
- **Why:** Real clinics must never see demo data or lose a save silently.
- **Revisit when:** The sandbox is no longer needed.

## 2026-12-26: Use Clerk for sign-in with Supabase for data
- **Status:** pivot
- **Context:** The first prototype used Supabase email sign-in ([#4](https://github.com/anandabhi25/Clinic_OS/pull/4), [#10](https://github.com/anandabhi25/Clinic_OS/pull/10); `docs/AUTH_FIX_SMTP_SETUP.md`).
- **Options considered:** Keep Supabase email sign-in; Clerk connected to Supabase as a third-party auth provider.
- **Decision:** Clerk and Supabase, with row level security. Without keys the app runs in Preview Sandbox mode.
- **Why:** Avoids Supabase's low email limit, gives password reset and Google sign-in, and needs no shared JWT secret. The sandbox lets previews work before accounts are linked.
- **Revisit when:** Clerk's cost or limits stop fitting.
