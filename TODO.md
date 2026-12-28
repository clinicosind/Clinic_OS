# To do

- [ ] **Run the new database migration** `supabase/migrations/202612280003_owner_doctor_signing.sql` before releasing this version. Until then, an owner's choice to sign as a doctor can't be saved.
- [ ] **Run the browser test on the live site** with Clerk's secret key set in your own terminal (`docs/END_TO_END_TEST.md`).
- [ ] **Move Clerk to a production instance** before real patients. It runs in development mode now.
- [ ] **Vercel: set Root Directory to `apps/web`** before the first deploy of the new folder layout, or the build fails.
- [ ] **Android app: connect the real clinic.** The app works, but only as a sandbox with example data. Once Clerk and Supabase are set up: turn on Clerk's Native API, add the three `EXPO_PUBLIC_...` keys to EAS (`apps/mobile/.env.example`), rebuild, and test sign-in on a real phone.
- [ ] **Android download link.** After that, put the link in `ANDROID_APP_URL` in `apps/web/src/lib/site-pages.ts`, which turns "Coming soon" into a download button. EAS links expire, so keep the APK somewhere permanent or use the Play Store.
- [ ] **iPhone app.** Same code, runs in the simulator. Sharing it needs a paid Apple Developer account.
- [ ] **Phone app: what the website has and it doesn't.** Move an approved booking, return a booking to review, book from a follow-up, manage doctors and invitations, automation rules, alerts, figures and the audit log.
- [ ] **Try the app on a real Android phone.** It has only run in the iPhone simulator.
- [ ] **Phone app: Hindi.** The website has it; the app is English only.
- [ ] **Someone with their own clinic can't accept an invitation to another.** Each person has one clinic for now.
- [ ] **Two tabs setting up at once could make two clinics.** Needs a database rule.
- [ ] **Limit waiting list spam** before sharing the page widely. The form has no rate limit yet.
- [ ] **Legal check of the privacy policy and terms** by someone qualified, before clinics store real patient data. Add the legal name of whoever runs Saarthi, and a named contact for complaints if the law requires one.
- [ ] **Set prices** and replace the text in `apps/web/src/lib/site-pages.ts` (`pricing`). Add a refunds page before taking payment.
- [ ] **Account deletion page** (`/delete-account`) before the phone app goes to a store.
- [ ] **Research papers: agree the plan, then build it.** Doctors with little time read a 5 to 30 minute version of a paper. Plan and open decisions: `docs/research-papers.md`.
- [ ] **Research papers: doctors only (must do before it is finished).** It stays open to all clinic staff, receptionists included, only while it is being built. Then allow the Doctor role and owners marked as doctors, in the database function `can_read_research()` and in `canReadResearch()`, not just by hiding the menu item.
