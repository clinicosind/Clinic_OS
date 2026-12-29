# End-to-end test

Checks that a new clinic can sign up and get through its first day. Use made-up patients only.

## In a browser, automatically

```bash
npx playwright install chromium   # once
E2E_URL=https://your-site npm run e2e
```

Without `E2E_URL` it tests `http://localhost:3000`. If login isn't set up there, the clinic test is skipped and the public pages are still checked.

- **Bot check:** Clerk may block the automatic sign-up. Set `CLERK_SECRET_KEY` in your own terminal for that run. The test reads it only from there and never prints it. Don't put it in a file that is committed.
- **Clerk must be in development mode.** The test uses a `+clerk_test` address, which gets no email and always accepts the code 424242.
- **What it leaves behind:** each run makes one Clerk user (`saarthi-e2e-…+clerk_test@example.com`) and one clinic (`E2E test clinic …`). Delete them in Clerk and Supabase now and then.
- It never sends the waiting list form, so no made-up people join the real list.

## By hand, about 10 minutes

1. **Home page.** Open every link in the top bar and footer. Android and iPhone say "Coming soon".
2. **Sign up** with a new email address. Name the clinic and choose "Yes, I see patients and sign notes". The app shows your clinic's name and "Doctor and owner".
3. **Add a doctor** with the shift 10:00 AM – 2:00 PM.
4. **Add a patient.** Both agreement boxes start unticked, and the record is refused until the first is ticked. With age 9, it also asks for a parent or guardian. Open the patient: the agreement shows the time and your name, and "Patient withdraws" turns it off.
5. **Make a booking.** It opens on a free time. Try 5 pm: it warns that this is outside the shift. Choose 10 am next week and "Queue as hold for staff approval".
6. **Try the same time again** in Approvals, "+ New hold request". It is refused and other times are offered.
7. **Approve** the booking.
8. **Write and sign a note** in Consultations with a follow-up in 7 days. It is locked afterwards.
9. **Follow-ups** shows the new task.
10. **Reload.** Everything is still there.
11. **Invite a receptionist** in Doctors, then sign up with that address in a private window. They see the same clinic and can't sign notes.
12. **Untick "I am a doctor and I sign notes"** in Doctors. Signing is refused, and the signed note is unchanged. Tick it again.
13. **Switch to Hindi** and look at each screen.
14. **My day.** Check a patient in and press "Seen": the visit appears under "Seen but not billed". Add your UPI ID in Doctors, make the bill, scan the code with your own UPI app and check the name and amount without paying. Mark it paid and it leaves the list.
15. **Start a course** on a patient, mark a session done, then undo it. Print a bill, and a prescription from a signed note.
16. **Sign out**, then open `/app`. It asks you to log in.
