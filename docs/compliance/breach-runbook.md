# If patient data may have leaked

Draft of 2026-12-29. Have a lawyer check it. Print it: you may not have access when you need it.

A breach is any loss, change, sharing or viewing of personal data that shouldn't have happened. A lost staff phone that is still signed in counts. **If unsure, start the clock and follow these steps.**

| Role | Name | Phone |
|---|---|---|
| Leads the response | _fill in, keep off GitHub_ | |
| Backup | _fill in, keep off GitHub_ | |
| Lawyer | _fill in, keep off GitHub_ | |

## First hour: write down and contain
1. Write down the time you noticed, who told you and what they saw. **The 6-hour and 72-hour limits run from here.**
2. Stop it. Choose what fits:
   - Staff account: in Clerk, end its sessions and lock the user.
   - Database: in Supabase, replace the leaked key, or pause the project if data is still leaving.
   - Website: in Vercel, roll back to the last good version.
3. Delete nothing. Save the logs from Supabase, Clerk and Vercel, and the clinic's activity log, before they expire.

## Within 6 hours: CERT-In
Report through [cert-in.org.in](https://www.cert-in.org.in). Send what you know; details can follow.

## Without delay: clinics, patients and the Board
1. **Each affected clinic.** It is responsible for its patients, so tell it first, by phone and then in writing.
2. **The Data Protection Board of India:** what happened, when, where and the likely effect.
3. **Each affected person,** in plain words, in Hindi or English: what happened, what it could mean for them, what is being done, what they should do, and who to call. Agree with the clinic who sends this.

## Within 72 hours: detailed report to the Board
The facts and cause, what was done to limit harm, who caused it if known, steps to stop it happening again, and how people were told.

The Board's powers and these DPDP duties start on 13 May 2027. Follow the steps now anyway; the CERT-In rule already applies.

## Afterwards
Within two weeks, write down the cause, the fix and the date it was fixed.

## Practice drill
Run this once before the first real patient, then every six months. It takes 45 minutes.

> At 11 am a clinic owner calls. A receptionist left last week, and her phone is still signed in and showing patients.

Do each step for real on a test clinic, up to sending anything outside. Note the time each took.

| Date | Who took part | Time to contain | What didn't work | Fixed on |
|---|---|---|---|---|
| | | | | |
