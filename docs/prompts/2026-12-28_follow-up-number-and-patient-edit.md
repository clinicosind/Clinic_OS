# Missing phone number and patient editing in the phone app

- **Date:** 2026-12-28
- **Tool and model:** Claude Code, Claude Opus 5.6
- **Branch / PR:** `fix/2026-12-28_dev/follow-up-number-and-patient-edit` into `dev`

## Prompts
1. After the live test, the owner picked from a list of next steps: fix the number bug and add patient editing to the phone app.

This is a summary. Exact wording is added only after the owner has read it, because this repo is public.

## Approach
- Tests first, against the real database rules. They failed for the missing number, the WhatsApp mark and the demo's duplicate numbers.
- Signing never saved the patient's number, and the website then showed the record's code. Signing now saves it, and both apps read the patient's current number, which also corrects old follow-ups.
- The phone's edit screen shares its form with "Register patient". Only changed fields are saved.

## Outcome
See `CHANGELOG.md` and `docs/decisions.md` ("Edits save only what changed, and numbers come from the patient").

## Handoff
- **Done:** the fixes on both apps and the phone's edit screen, tried in the iPhone simulator with example patients.
- **Not verified:** the phone app on Android, and with real login.
- **Next:** real login in the phone app; see `TODO.md`.
