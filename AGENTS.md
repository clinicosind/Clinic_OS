<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Saarthi ClinicOS: guide for AI agents

Everything below is specific to this repo. The owner's shared agent rules live in a private repo (`kadeep47/agents-workflow`); read them if you have access (`gh api repos/kadeep47/agents-workflow/contents/AGENTS.md -H "Accept: application/vnd.github.raw"`). This file wins on conflicts.

## What this is
A bilingual (English and Hindi) clinic operations app for dermatology and orthopaedics clinics in India: bookings, approvals, calendar, consultations, patients, follow-ups and doctors. It also serves a standalone policy assistant. Staff approve every booking and doctors sign every note.

**Stage:** MVP

## Layout
One backend, two front ends. Read the `AGENTS.md` inside an app before changing it.

- `supabase/`: the backend, migrations and setup steps. A rule that protects patient data must be here too, because anyone can call the database with the public key.
- `packages/core/`: types, clinic rules, validation and data stores, written once for both apps. It must not import React, Next.js or Expo, or read environment variables (`tests/monorepo-boundary.test.ts` checks this).
- `apps/web/`: the Next.js website (public pages, landing page at `/`, clinic app at `/app`)
- `apps/mobile/`: the Expo app for Android and iPhone. The two apps never import each other.
- `tests/`: tests for everything, run by `npm test`
- `scripts/`: local checks, and the research papers batch job (`scripts/research/README.md`). It can cost money: only the owner runs it with `--spend`
- `docs/`: `decisions.md`, `prompts/`, product and design documents
- `TODO.md`: open work

## Commands
- Install: `npm ci`
- Run the website: `npm run dev`. Run the phone app: `npm run mobile`. Without keys the website's `/app` says login isn't set up yet, and the phone app opens its labelled demo.
- Test: `npm test`
- Lint and types: `npm run lint`, `npm run typecheck`
- Tests, types, lint and build: `npm run check`
- All repo checks: `bash scripts/check-all.sh`
- Push: `bash scripts/push.sh` (runs the checks first)

## Services
Clerk (sign-in), Supabase (database), Vercel (hosting). Setup: `supabase/README.md`. Expo builds the phone app. Variable names: `apps/web/.env.example`, `apps/mobile/.env.example`. No MCP servers are part of this repo.

## Repo rules
1. `main` and `dev` always exist. Never delete them.
2. Every change goes by PR into `dev`, then by PR from `dev` into `main`. Never commit or push directly to either, so each change can be reviewed and undone. An urgent production fix may PR into `main`, then `main` is merged back into `dev`.
3. Branch names: `<type>/<YYYY-MM-DD>_<base>/<short-description>`, cut from `dev`. Conventional commits.
4. Merge with merge commits, so history is kept. Delete merged feature branches.
5. Tests first: write the failing test, then the change.
6. Every change updates `CHANGELOG.md` and `docs/prompts/`, and `docs/decisions.md` when a decision was made.
7. No GitHub Actions. Checks run locally.
8. No secrets or personal details in git. This repo is public, prompt logs included.
9. Say only what the app does. For example, do not say a message was sent when nothing is sent.

## TODO
Check `TODO.md` before starting work, and keep it current.
