<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Layout

One backend, two front ends. Read the `AGENTS.md` inside an app before changing it.

- `supabase/`: the backend. A rule that protects patient data must be here too, because anyone can call the database with the public key.
- `packages/core/`: shared types, clinic rules, validation and storage, written once. It must not import React, Next.js or Expo, or read environment variables (`tests/monorepo-boundary.test.ts` checks this).
- `apps/web/` (Next.js) and `apps/mobile/` (Expo, Android and iPhone). They never import each other.
- `tests/`: tests for everything. Run `npm run check` before a pull request.
