# New colours, doctor animations and Indian example names

- **Date:** 2026-12-28
- **Tool and model:** Claude Code, Claude Opus 5.6
- **Branch / PR:** `feat/2026-12-28_dev/navy-mint-design` into `dev`

## Prompts
1. The owner asked for more doctor-themed animation, the colours of the earlier version of the site, and classic Indian names in place of general English ones, because the product is for clinics in India.

This is a summary. Exact wording is added only after the owner has read it, because this repo is public.

## Approach
- Tests first, for the names, the palette's contrast, the pause control and the reduced-motion rule.
- The colours were read from the earlier site. The clinic app's inner screens already used them, so only the public pages, login screens and phone theme changed.
- The doctor is an SVG moved by CSS, with no new library.

## Outcome
See `CHANGELOG.md` and `docs/decisions.md` ("Navy and mint design, and Indian example names").

## Handoff
- **Done:** checked in a browser at computer and phone widths, including pausing.
- **Not verified:** the new colours on a phone, and the loading screens with a real login.
- **Next:** the phone app needs a new build to show the new colours.
