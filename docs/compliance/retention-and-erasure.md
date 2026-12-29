# How long data is kept, and how to delete it

Draft of 2026-12-29. ⚠️ The periods need a lawyer's confirmation.

| Data | Keep for | Why |
|---|---|---|
| Patient record, signed notes, appointments, follow-ups | At least 3 years after the last visit | Medical Council code, as described in the strategy playbook ⚠️ |
| A child's record | Ask the lawyer; often longer | ⚠️ |
| Bills | Ask an accountant; tax law sets the period | ⚠️ |
| Consent answers | As long as the patient's record | Proof that the patient agreed |
| Activity log | At least 1 year. The database refuses to delete it sooner. | DPDP Rule 8 |
| Staff accounts | Until the person leaves, then remove their access the same day | |
| Waiting list | Until the person asks, or the list is no longer needed | Our privacy policy |

Nothing is deleted automatically today.

## When a patient asks to see, correct or delete their details
1. The clinic checks that the person is the patient, or the child's parent or guardian.
2. Write down the date. The answer is due within 90 days; aim for 7.
3. **See:** show or print the record. There is no export button yet.
4. **Correct:** edit the patient. A signed note can't be changed; the doctor writes a new one.
5. **Stop using it:** open the patient and choose "Patient withdraws".
6. **Delete:** if the record must still be kept by law, tell the patient until when, and record the withdrawal now. If there is a complaint, court case or insurance claim, keep it until that ends. Otherwise ask us to delete it.

## Deleting a patient (Saarthi team only)
Needs the clinic's written request. There is no button, so one person does it in Supabase while another checks. Bookings, notes, follow-ups and bills keep a copy of the name, so deleting the patient alone isn't enough. Remove or blank those first, then the patient; the consent answers and treatment courses go with the patient. Bills stay, without the link to the patient, because the clinic may need them for tax. The activity log keeps only the record's code.
