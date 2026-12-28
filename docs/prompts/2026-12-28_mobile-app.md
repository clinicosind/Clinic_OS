# Phone app and the split into two front ends

- **Date:** 2026-12-28
- **Tool and model:** Claude Code, Claude Opus 5.6
- **Branch / PR:** `feat/2026-12-28_dev/mobile-app` into `dev`

## Prompts
1. > there's a single backend and there are two different front ends. One is like Android build or like app application, which has both iOS and Android. Another is web front end.

This is an excerpt. The full wording is added only after the owner has read it, because this repo is public.

## Approach
- npm workspaces: `apps/web`, `apps/mobile` and `packages/core`. Clinic rules moved to core unchanged, so both apps and the tests use one copy.
- One Expo app for Android and iPhone, using the same Supabase store as the website. Without keys it is a labelled sandbox with example patients.
- The first Android build failed because npm had installed newer native packages than Expo SDK 58 is built with. They are now pinned, and a test checks them.
- A second session then reviewed the whole branch, ran every check again and tried the app in the iPhone simulator. It found the five phone app bugs listed under Fixed in `CHANGELOG.md`.

## Outcome
See `CHANGELOG.md`, `docs/decisions.md` ("Clinic rules live once, in a shared package") and the pull request.

## Handoff
- **Done:** the split, the phone app in sandbox mode, an installable Android file (link in the pull request).
- **Not verified:** the app has never run on an Android phone. Real sign-in and live clinic data have never been tried in the phone app.
- **Next:** see `TODO.md`. Vercel's Root Directory must become `apps/web` when this merges.
