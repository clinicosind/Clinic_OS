# Clerk + Supabase Backend Setup

Saarthi ClinicOS uses **Clerk** for authentication (Email/Password, Password Reset, Google OAuth, and Mobile OTP) paired with **Supabase PostgreSQL + Row Level Security (RLS)** via Supabase's native **Clerk Third-Party Auth** integration.

No shared JWT secrets or custom password flows are required.

## 1. Configure Clerk

1. Create a Clerk application at [dashboard.clerk.com](https://dashboard.clerk.com).
2. Enable the sign-in methods you want (Email + Password, Google OAuth, and optionally Phone OTP).
3. In **Clerk Dashboard -> Integrations -> Supabase**, click **Activate with Supabase** and copy your **Clerk Domain** (for example `your-instance.clerk.accounts.dev`).
4. In **Sessions -> Customize session token**, add `"email": "{{user.primary_email_address}}"`. Staff invitations are matched on this email; without it invited staff can't join.
5. Copy `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` from **API Keys**.

## 2. Configure Supabase

1. Create a new Supabase project at [supabase.com](https://supabase.com).
2. Open **Authentication -> Sign In / Providers -> Third-Party Auth**, click **Add provider -> Clerk**, and paste your **Clerk Domain**.
3. Open **SQL Editor**, paste and run:
   - `supabase/migrations/202612260001_saarthi_clerk_hardened.sql`
   - then `supabase/migrations/202612280001_invites_and_booking_rules.sql`
   - then `supabase/migrations/202612280002_waitlist.sql` (landing page waiting list; read it in Table Editor -> `waitlist_signups`)
   - then `supabase/migrations/202612280003_owner_doctor_signing.sql` (lets an owner who is a doctor sign notes)
   - then `supabase/migrations/202612290001_consent_and_records.sql` (patient consent, signing times and the activity log; run it at the same moment as the matching release)
   - then `supabase/migrations/202612290002_courses_and_bills.sql` (treatment courses, bills and shared phone numbers; same release)
   - then `supabase/migrations/202612300001_any_specialty.sql` (doctors of any specialty; run it before the matching release)
   *(Note: `202607240001_saarthi_beta.sql` is kept only for historical reference from the pre-Clerk prototype — do not apply it on a fresh Clerk-backed project.)*
4. Open **Database -> Security Advisor** and confirm every table in `public` reports **Row Level Security enabled** with zero anonymous access.
5. Copy `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or anon key) from **Project Settings -> API**.

## 3. Set Environment Variables (Local & Vercel)

Add these four variables to `apps/web/.env.local` (for local development) and **Vercel -> Project Settings -> Environment Variables** (for Preview & Production):

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
CLERK_SECRET_KEY=sk_...
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

The phone app uses the same project through three public variables, listed in `apps/mobile/.env.example`. In Clerk, also turn on **Native applications -> Native API**. Never give the phone app a secret key.

## Security Guarantees Enforced in SQL

- **Strict tenant isolation:** every table is scoped by `clinic_id` via `is_clinic_member(clinic_id)`.
- **No role escalation:** `clinic_memberships` and `staff_invitations` writes require `is_clinic_admin(clinic_id)`. Receptionists cannot promote themselves to Administrator.
- **Who can sign:** staff with the Doctor role, or the clinic's owner once they mark themselves as a doctor (`set_owner_is_doctor`, logged). Memberships can't be written directly.
- **Doctor-only clinical signatures:** `consultation_notes` transitions to `APPROVED_LOCKED` require `is_clinic_doctor(clinic_id)` + `content_hash` + `approved_at`. Locked notes are immutable.
- **Draft-to-signed transition:** `notes_draft_update` includes an explicit `WITH CHECK` clause allowing authors with the `DOCTOR` role to sign saved drafts.
- **Clash-checked bookings:** `create_booking_checked(...)` uses a transaction advisory lock to reject `ON_LEAVE` doctors and overlapping slots.
- **No double-booking:** the `bookings_no_doctor_overlap` constraint also covers moved and restored bookings.
- **Verified invitations:** an invitation is matched only on the email in the sign-in token, never one sent by the browser.
- **Consent first:** patients are added only by `register_patient(...)`, together with their agreement. `patient_consents` keeps every answer and can't be written directly.
- **Bills and courses:** written only through functions. The database works out totals and bill numbers. Follow-up staff can't read bills, and only administrators cancel them or change the UPI ID.
- **Trustworthy log:** the database sets the name and time on every `audit_log` entry. Entries can't be changed, or deleted for a year. Because of this, deleting a clinic fails; to remove a test clinic, disable the `lock_audit_log` trigger first and enable it again afterwards.
- **Zero anonymous exposure:** `revoke all on all tables in schema public from anon`.
