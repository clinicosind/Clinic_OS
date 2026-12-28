# Research papers for doctors with little time

- **Date:** 2026-12-28
- **Tool and model:** Claude Code, Claude Opus 5.6
- **Branch / PR:** `feat/2026-12-28_dev/research-library` into `dev`

## Prompts
1. The owner asked for research papers in versions of 5 to 30 minutes or complete, below the Policy assistant, made in one batch, with the reading place remembered, for doctors only in the end. They asked for suggestions first.
2. The owner approved the plan with the four recommended choices (who can open it, which licences, a doctor's approval, which AI).

This is a summary. Exact wording is added only after the owner has read it, because this repo is public.

## Approach
- Plan first (`docs/research-papers.md`), with licences, the PubMed Central service and AI prices checked the same day.
- Tests first, against the real database rules. The batch job was tested with a pretend AI and a made-up paper.
- The browser check found that leaving a paper reset the reading place to the start, because scrolling to the top counted as reading. Fixed.

## Outcome
See `CHANGELOG.md` and `docs/decisions.md` ("Research papers, shortened beforehand by AI and approved by a doctor").

## Handoff
- **Done:** tables and access rules, shared rules, batch job with a free dry run, library, reader, requests and approval screens.
- **Not verified:** with a real login, on the live database, or with real AI versions. No money has been spent.
- **Next:** the research items in `TODO.md`, in order.
