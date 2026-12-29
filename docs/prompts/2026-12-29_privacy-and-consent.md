# Privacy, consent and trustworthy records

- **Date:** 2026-12-29
- **Tool and model:** Claude Code, Claude Opus 5.6
- **Branch / PR:** `feat/2026-12-29_dev/privacy-and-consent`

## Prompts
1. A collaborator shared a strategy and compliance playbook and asked for the repo to be compared with it, made to follow its compliance section, and for recommendations on what to add.

This is a summary. Exact wording is added only after its author has read it, because this repo is public. The playbook is not in the repo.

## Approach
- Compared the 15 compliance rows of the playbook with the code and the public website. Result: `docs/compliance/README.md`.
- Tests first for the database rules, run against the real migrations. The signing, log and delete tests were seen failing without the new rules.
- First design loaded consents as a separate list. Dropped, because Supabase returns at most 1000 rows, and a large clinic would have seen false "no agreement" warnings. The latest answer is now on the patient; the history is in its own table.
- The playbook also suggests publishing prices. Not done: that is the owner's decision.

## Outcome
See `CHANGELOG.md` and the two entries of this date in `docs/decisions.md`.

## Handoff
- **Not verified:** the phone screens on a phone, the signed-in website with real keys, and the live dashboards. No lawyer has read any of the text.
- **Next:** the "Before the first real patient" items in `TODO.md`.
