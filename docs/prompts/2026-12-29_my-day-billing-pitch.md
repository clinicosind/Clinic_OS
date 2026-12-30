# My day, bills and a page for clinic owners

- **Date:** 2026-12-29
- **Tool and model:** Claude Code, Claude Opus 5.6
- **Branch / PR:** `feat/2026-12-29_dev/my-day-billing-pitch`, built on `feat/2026-12-29_dev/privacy-and-consent`

## Prompts
1. A collaborator asked for a comparison with competing products.
2. They then asked for the clinic day to be run from the calendar, an adjustable price that is not final, the policy assistant shown as coming soon, and something to pitch to clinic owners.
3. They asked for everything to be merged and released, tested as a clinic would use it, and for the faults found to be fixed.

This is a summary. Exact wording is added only after its author has read it, because this repo is public.

## Approach
- Rivals already sell calendars, records and AI notes, some for less. So the work went into one list of unfinished work, and the bills and courses it needs.
- Tests first for the database rules, run against the real migrations.
- The calculator starts at zero, so the total is the clinic's own and not a claim of ours.

## Outcome
See `CHANGELOG.md` and the first five entries of this date in `docs/decisions.md`.

## Handoff
- **Checked in a browser with made-up patients:** My day, a bill from start to paid, a course session, the printed bill and prescription, the UPI code (decoded, not paid), and the public pages at 320 and 375 pixels wide.
- **Second round:** the whole app was run against the real migrations in a local database, with only the login replaced, as an owner, receptionist, doctor and follow-up caller. It found the faults listed under "Fixed" in `CHANGELOG.md`.
- **Released:** both migrations were run on the live database, then `dev` was merged to `main`. The public-page tests passed on the live site. A made-up clinic's day was run on the live database as a signed-in user and rolled back, so nothing was kept.
- **Checked signed in on the live site, 2026-12-30:** every screen opens without errors, at tablet and phone width. The faults it found are under that date in `CHANGELOG.md`.
- **Not verified:** saving through the live screens, a real UPI payment, a real printer, and the phone app.
- **Next:** show `/for-clinics` to five clinic owners.
