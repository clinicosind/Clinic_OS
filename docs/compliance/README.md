# Compliance status

Where the product stands against India's data protection and health record rules. Checked on **2026-12-29** by reading this repo and the public website. The live Supabase, Clerk and Vercel dashboards were **not** checked.

This is engineering work, not legal advice. A healthcare and privacy lawyer must review the notice, the privacy policy, the clinic agreement and the retention rules before any real patient is entered.

## Dates and duties

| Rule | What it asks | Source, checked 2026-12-29 |
|---|---|---|
| DPDP Act 2023 and Rules 2025 | Main duties, including notice, consent, patient rights and penalties, start on 13 May 2027 | ✅ [DSCI brief](https://www.dsci.in/files/content/knowledge-centre/2025/Insight-Brief-on-DPDP-Rules.pdf) |
| DPDP Rule 7 | Tell the Board and affected people without delay; detailed report to the Board within 72 hours | ✅ same |
| DPDP Rule 8 | Keep personal data, traffic data and processing logs for at least one year | ✅ same |
| DPDP Rule 14 | Answer complaints within 90 days | ✅ same |
| DPDP Rule 12, Fourth Schedule | Clinics have a limited exemption from parental consent, only as far as needed to give care | ⚠️ secondary sources; lawyer to confirm. We ask for consent anyway. |
| CERT-In directions, 28 April 2022 | Report listed cyber incidents within 6 hours; keep system logs for 180 days | ✅ [Khaitan & Co](https://khaitanco.com/sites/default/files/2022-04/Ergo_30042022.pdf) |
| NMC advisory on signing clinical documents, 13 October 2026 | Audit trails, time stamps, no shared logins | ⚠️ from the strategy playbook, not checked |

## Status

**Done** means in the code and tested. **You** means a person must do it.

| # | Area | Status |
|---|---|---|
| 1 | Signed notes | **Done:** signer ID and time on every signed note; the time now comes from the database. **You:** tell clinics never to share logins. |
| 2 | Activity log | **Done:** name and time set by the database, can't be edited, can't be deleted for a year, only administrators read it. **Gap:** opening a record is not logged, and changes made outside the app with a staff login are not all logged. |
| 3 | Notice and consent | **Done:** notice in Hindi and English, separate answers for the record and for WhatsApp, version, time, who recorded it, withdrawal, poster with QR code. Voice calls and AI notes are not asked about, because they don't exist. |
| 4 | Privacy policy and complaints | **Done:** policy text. **You:** choose the named person and set `GRIEVANCE_OFFICER` in `apps/web/src/lib/site-pages.ts`. |
| 5 | Roles | **Done:** stated in the policy, and a draft [clinic agreement](clinic-data-agreement.md). **You:** legal review, then sign one with each clinic. |
| 6 | Location and companies used | **Done:** public list, website functions set to Mumbai. Patient data goes from the browser to Supabase and is not sent to Clerk. **You:** confirm the region in the Supabase dashboard. |
| 7 | Security basics | Supabase says it encrypts stored data ([source](https://supabase.com/security), 2026-12-29). **You:** require MFA in Clerk, check the plan's backups, and try a restore. |
| 8 | Breach readiness | **Done:** [runbook](breach-runbook.md). **You:** fill in the names and run the drill. |
| 9 | Retention and erasure | **Done:** [draft schedule and steps](retention-and-erasure.md). **Gap:** no export or erasure button. |
| 10 | Children | **Done:** under 18, the database refuses to save without a named parent or guardian. A parent and child can share a phone number. |
| 11 | AI | No AI service gets patient, staff or clinic details. Claude shortens published research papers in a batch job, and gets only their text. Before connecting AI to patient data: mask names, get no-training terms, add a consent question. |
| 12 | WhatsApp | Nothing is sent automatically. Staff can open a ready message in their own WhatsApp, only for patients who agreed, with no treatment or illness in it. Before automatic messages: approved templates, no diagnosis in messages, honour STOP. |
| 13 | ABDM | Not integrated, and not claimed anywhere. |
| 14 | Billing and pharmacy | **Done:** simple bills; payments go straight to the clinic by UPI. **Gap:** no GST tax invoices. **You:** ask an accountant. Pharmacy is not built. |
| 15 | Video visits | Not connected. |

**Before the first real patient:** the "You" items in rows 4, 5, 6, 7 and 8, the lawyer's review, and a production Clerk instance (`TODO.md`).

## Two lines for the front desk

> "Your details will be saved on the clinic's computer system so the doctor can treat you. This notice explains it. Is that all right? And may we send reminders on WhatsApp? You can say no to that."

> "आपके इलाज के लिए आपकी जानकारी क्लिनिक के सिस्टम में रखी जाएगी। यह सूचना इसके बारे में बताती है। क्या यह ठीक है? और क्या हम WhatsApp पर रिमाइंडर भेज सकते हैं? इसके लिए आप मना कर सकते हैं।"

Print the poster from `/consent-poster`.

## Changing the notice

Edit `NOTICE` and `NOTICE_VERSION` in `packages/core/src/domain/consent.ts`. Every patient is then shown as needing to be asked again, and posters must be reprinted.

The QR code is a fixed picture. If the website's address changes, change `PATIENT_NOTICE_URL` and make it again with the Python package `segno`:

```bash
python -c "import segno; segno.make('https://NEW-ADDRESS/patient-notice', error='m', micro=False).save('apps/web/public/patient-notice-qr.svg', border=4, xmldecl=False, omitsize=True)"
```
