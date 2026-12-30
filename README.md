# Saarthi ClinicOS

> Bilingual, human-controlled clinic operations platform for clinics of any kind in India with one to five doctors. A policy assistant is coming soon.

## How the code is laid out

One backend, two front ends:

| Folder | What it is |
|---|---|
| `supabase/` | The backend: database tables and the rules that protect them, used by both apps |
| `packages/core/` | Shared TypeScript: types, clinic rules, validation, and the Supabase storage (plus the phone app's demo storage) |
| `apps/web/` | The website (Next.js) |
| `apps/mobile/` | The Android and iPhone app (Expo) |
| `tests/` | Tests for all of the above |

A rule such as "only a doctor can sign a note" is written once in `packages/core` and enforced again by the database.

## What is in this repository

1. **Saarthi ClinicOS Web App (`apps/web/`)** — Next.js App Router application covering:
   - `My day`: one list of what is still open today, for one doctor or the whole clinic
   - Bills with a UPI code, treatment courses, and printed bills and prescriptions
   - Command centre with live clinic metrics, patient flow, and alerts
   - Staff-approved booking workflow (`Approvals`) with conflict detection
   - Shared clinic calendar (`Clinic calendar`) with doctor lanes and Today / Tomorrow / Week views
   - Consultation review (`Consultations`) with editable drafts, doctor sign & lock, and follow-up generation
   - Patient records (`Patients`) with search, registration, and longitudinal timelines
   - Follow-up engine (`Follow-ups`) with task management and automation rules
   - Doctor & team management (`Doctors`) with shifts, leave handling, and staff invitations
   - Bilingual English / Hindi UI (`EN` / `हि`)
2. **Phone app (`apps/mobile/`)** — For staff: today's appointments, booking approvals, new bookings, patients with allergy warnings, follow-ups, and consultation notes a doctor can sign and lock.
3. **Policy & Compliance Assistant (`apps/web/public/policy-assistant.html`)** — Coming soon. The file is kept, but its address opens the roadmap (see `apps/web/next.config.ts`).
4. **Database & Migrations (`supabase/migrations/`, `database/`)** — PostgreSQL schema with Row Level Security (RLS) and audit logging.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend & API | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 |
| Phone app | Expo SDK 58, React Native, Expo Router, built with EAS |
| Authentication | Clerk (`@clerk/nextjs`, `@clerk/expo`) with Email, Password Reset, Google OAuth & Mobile OTP |
| Backend / DB | Supabase (PostgreSQL + Row Level Security via Clerk Third-Party Auth) |
| External Adapters | Provider-neutral interfaces in `apps/web/src/integrations/` (Calendar, WhatsApp, SMS fallback, Voice, Video, Clinical AI) |
| Hosting | Vercel, with **Root Directory** set to `apps/web` |

## Local Setup

```bash
npm install
cp apps/web/.env.example apps/web/.env.local
npm run dev
```

Open `http://localhost:3000` for the landing page, `/app` for the clinic workspace, and `/for-clinics` for the page to show clinic owners.

- **Without keys:** the public pages work, and `/app` says login isn't set up yet.
- **With Clerk and Supabase keys:** people sign up, name their clinic and save data. See `supabase/README.md` for the setup.
- Accounts are for testing. Please don't enter real patients yet.

## Phone app

```bash
cp apps/mobile/.env.example apps/mobile/.env.local   # leave blank for the Preview Sandbox
npm run mobile                                       # then open it in Expo Go or a simulator
```

Build an Android file (APK) that can be installed directly:

```bash
cd apps/mobile
npx eas-cli build --platform android --profile preview
```

EAS builds don't read `.env.local`. When the Clerk and Supabase **public** keys exist, add them as EAS environment variables for the `preview` environment, then build again. Keys are fixed inside each build, so an installed sandbox app stays a sandbox.

## Validation

```bash
npm run check   # typecheck + lint + tests + production build
```

To walk through a clinic's first day in a real browser, see [docs/END_TO_END_TEST.md](./docs/END_TO_END_TEST.md).

Individual commands:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Documentation Index

| Document | Purpose |
|---|---|
| [docs/PRD.md](./docs/PRD.md) | Product requirements, booking & clinical-note rules, release gates |
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | End-to-end technical design |
| [docs/API_AND_EVENTS.md](./docs/API_AND_EVENTS.md) | API contracts, state transitions, idempotency, event envelope |
| [docs/BETA_SECURITY.md](./docs/BETA_SECURITY.md) | Security boundary and beta readiness checklist |
| [docs/compliance/](./docs/compliance/README.md) | Data protection status, breach runbook, retention, clinic agreement |
| [docs/EXECUTION_PLAN.md](./docs/EXECUTION_PLAN.md) | Delivery phases and test plan |
| [supabase/README.md](./supabase/README.md) | Supabase + Clerk setup and migration instructions |
| [ClinicOS - Architecture Plan.md](./ClinicOS%20-%20Architecture%20Plan.md) | Policy assistant & platform roadmap |
| [ClinicOS - Enterprise Dashboard.md](./ClinicOS%20-%20Enterprise%20Dashboard.md) | Dashboard layout, roles, and KPI definitions |
| [Integration & API Guide.md](./Integration%20%26%20API%20Guide.md) | Provider integration contracts and webhooks |
| [ClientRequirements.md](./ClientRequirements.md) | Functional and non-functional requirements |

## Safety Boundary

Saarthi drafts and routes administrative and clinical workflows. It does not independently diagnose, prescribe, sign clinical notes, or handle medical emergencies. All patient-facing bookings and clinical notes require explicit staff/doctor approval.
