# Saarthi for clinics of any kind

- **Date:** 2026-12-30
- **Tool and model:** Claude Code, Claude Opus 5.6
- **Branch / PR:** `feat/2026-12-30_dev/any-clinic`

## Prompts
1. A collaborator asked how to turn the first clinics into users and then paying customers, and whether the app was ready for them.
2. They then said it should suit any clinic with one to five doctors, with nothing specific to skin, bone or any other specialty.

This is a summary. Exact wording is added only after its author has read it, because this repo is public.

## Approach
- The database rule was loosened instead of listing more specialties, so saved rows stay valid and the older app keeps working.
- Tests first, including one that upgrades a clinic already in use, and one that fails if skin or bone wording returns.

## Outcome
See `CHANGELOG.md` and the first entry of this date in `docs/decisions.md`.

## Handoff
- **Next:** run the migration on the live database, then release.
