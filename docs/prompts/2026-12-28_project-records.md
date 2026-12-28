# Project records, and the prompts behind the day's work

- **Date:** 2026-12-28
- **Tool and model:** Claude Code. These records: Claude Sonnet 5.6.
- **Branch / PR:** `docs/2026-12-28_dev/project-records` into `dev`

## Prompts
These are excerpts from longer messages, in the owner's exact words. They cover several pieces of work from the same day.

1. > Please check the code of Clinic OS, and I am very much into test-driven development. So start putting in bunch of tests that you think is more important here.
2. > In the main page, we can have a waiting list in which people can put their details like name, number, email, in which region they are from, what's the pin code of that region, and what the ideal time to contacting them is
3. > there's a single backend and there are two different front ends. One is like Android build or like app application, which has both iOS and Android. Another is web front end.
4. > make sure that main and dev always exist. And whenever a branch is merged, we delete the branch, we maintain the history, we put everything in the change log, we document everything, we commit everything, we have a decision.md that has all the decisions that made

## Approach
The changelog and decisions were rebuilt from commits and merged pull requests. Where no reason was written down, the log says so. Check scripts were copied from the shared templates; `check-all.sh` was written for this repo.

## Outcome
Prompt 1 led to [#12](https://github.com/anandabhi25/Clinic_OS/pull/12) and prompt 2 to [#14](https://github.com/anandabhi25/Clinic_OS/pull/14). Prompt 3 is in progress. Prompt 4 led to this change: `AGENTS.md`, `CHANGELOG.md`, `docs/decisions.md`, this log and `scripts/`.

## Handoff
- **Done:** records and local checks.
- **Not done:** the restructure into `apps/web`, `apps/mobile` and `packages/core`, and the Expo app (other branch).
- **Not verified:** earlier sessions' full prompts are not in this repo.
- **Next:** review and merge into `dev`; update the layout in `AGENTS.md` when the restructure merges.
