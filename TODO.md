# To do

- [ ] **Vercel: set Root Directory to `apps/web`** before the first deploy of the new folder layout, or the build fails.
- [ ] **Android app: connect the real clinic.** The app works, but only as a sandbox with example data. Once Clerk and Supabase are set up: turn on Clerk's Native API, add the three `EXPO_PUBLIC_...` keys to EAS (`apps/mobile/.env.example`), rebuild, and test sign-in on a real phone.
- [ ] **Android download link.** After that, change "Coming soon" to a download link in `apps/web/app/page.tsx`. EAS links expire, so keep the APK somewhere permanent or use the Play Store.
- [ ] **iPhone app.** Same code, runs in the simulator. Sharing it needs a paid Apple Developer account.
- [ ] **Phone app: what the website has and it doesn't.** Correct a patient's details or allergies (most urgent, for safety), move an approved booking, return a booking to review, book from a follow-up, manage doctors and invitations, automation rules, alerts, figures and the audit log.
- [ ] **Try the app on a real Android phone.** It has only run in the iPhone simulator.
- [ ] **Phone app: Hindi.** The website has it; the app is English only.
- [ ] **Open the waiting list.** Set up Supabase (`supabase/README.md`); the form opens once the keys are in Vercel and the site is redeployed.
- [ ] **Limit waiting list spam** before sharing the page widely. The form has no rate limit yet.
- [ ] **Legal check of the privacy policy and terms** by someone qualified, before clinics store real patient data. Add the legal name of whoever runs Saarthi, and a named contact for complaints if the law requires one.
- [ ] **Set prices** and replace the text in `apps/web/src/lib/site-pages.ts` (`pricing`). Add a refunds page before taking payment.
- [ ] **Account deletion page** (`/delete-account`) before the phone app goes to a store.
