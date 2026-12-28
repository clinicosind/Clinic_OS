# Standard website pages

- **Date:** 2026-12-28
- **Tool and model:** Claude Code, Claude Opus 5.6
- **Branch / PR:** `feat/2026-12-28_dev/website-pages` into `dev`

## Prompts
1. > Can you go through the agent workflows folder? In agent workflow folder, if it is not updated for a website, please update for a website. The website would have policy about, and then there are a bunch of pages that each and every website, production website, should have about us, all of this, and feature development, pricing, all of this, right? About product, about us, feature, contact us, all of this features. Can we have this? And if it is not present in agent workflow website part, please add there as well. And can you fix that here as well?

## Approach
The shared rule book got a page list first; this change applies it here. Page text was checked against the code, so placeholders (WhatsApp, SMS, voice, video, AI) appear only on the roadmap or as "not yet".

## Outcome
Nine pages, a footer, a 404 page, a sitemap and `robots.txt`. See `CHANGELOG.md` and `docs/decisions.md`.

## Handoff
- **Done:** pages and tests in `tests/website-pages.test.ts`.
- **Not verified:** nobody qualified has checked the privacy policy or terms.
- **Next:** see `TODO.md`. The restructure branch must move these files to `apps/web`.
