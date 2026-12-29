# My day, bills and a page for clinic owners

- **Date:** 2026-12-29
- **Tool and model:** Claude Code, Claude Opus 5.6
- **Branch / PR:** `feat/2026-12-29_dev/my-day-billing-pitch`, built on `feat/2026-12-29_dev/privacy-and-consent`

## Prompts
1. A collaborator asked for a comparison with competing products.
2. They then asked for the clinic day to be run from the calendar, an adjustable price that is not final, the policy assistant shown as coming soon, and something to pitch to clinic owners.

This is a summary. Exact wording is added only after its author has read it, because this repo is public.

## Approach
- Rivals already sell calendars, records and AI notes, some for less. So the work went into one list of unfinished work, and the bills and courses it needs.
- Tests first for the database rules, run against the real migrations.
- The calculator starts at zero, so the total is the clinic's own and not a claim of ours.

## Outcome
See `CHANGELOG.md` and the first five entries of this date in `docs/decisions.md`.

## Handoff
- **Checked in a browser with made-up patients:** My day, a bill from start to paid, a course session, the printed bill and prescription, the UPI code (decoded, not paid), and the public pages at 320 and 375 pixels wide.
- **Not verified:** the signed-in website with the real database, a real UPI payment, a real printer, and the phone app.
- **Next:** run both migrations with the release, then show `/for-clinics` to five clinic owners.
