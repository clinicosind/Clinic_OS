# Cleaner, more fluid website

- **Date:** 2026-12-30
- **Tool and model:** Claude Code, Claude Opus 5.6
- **Branch / PR:** `feat/2026-12-30_dev/cleaner-fluid-ui` into `dev`

## Prompts
1. While an introduction video was being made, the owner asked for the website to look as clean, simple and fluid as the video, without changing its colours, starting from the latest code.

This is a summary. Exact wording is added only after the owner has read it, because this repo is public.

## Approach
- Tests first, for the fonts, the daily figure, the less-motion rule and how a counting number is read aloud.
- Colours were left alone. The changes are type, space and movement.

## Outcome
See `CHANGELOG.md` and `docs/decisions.md` ("Smoother screens with plain CSS and our own fonts").

## Handoff
- **Done:** the home page, `/for-clinics` and My day at computer and phone widths, plus the calendar, patients, the bill and booking windows, and My day in Hindi. The signed-in screens were checked with made-up data in a temporary preview.
- **Not verified:** the signed-in screens with a real login, and Safari or Firefox.
- **Next:** the introduction video is not on the website yet.
