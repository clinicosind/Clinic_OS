# Research papers batch job

Gathers openly licensed papers, makes the shorter versions, checks them and stores them. The why is in `docs/research-papers.md`. It never reads clinic tables.

**1. Dry run. Free, needs no keys.** Shows the papers, their licences, the versions and the cost.

```bash
npm run research -- --topic "acne vulgaris treatment" --specialty DERMATOLOGY --max 3
```

**2. Make the versions.** Needs `ANTHROPIC_API_KEY` in `scripts/research/.env` (copy `.env.example`). Costs money, and never more than `--max-usd`.

```bash
npm run research -- --topic "acne vulgaris treatment" --specialty DERMATOLOGY --max 3 --spend --max-usd 10
```

**3. Store them.** Needs the two Supabase values, and the migration `202612280004_research_papers.sql`. Add `--store` to either command above.

Other choices: `--papers PMC123,PMC456` for exact papers, `--requests` for what doctors asked for, `--model claude-sonnet-5-6` for half the price, `--retry-failed` to try given-up versions again.

- Safe to stop and run again. Finished work is kept in `work/research` (git-ignored) and is not paid for twice. A batch can take up to a day.
- `--max-usd` compares with the most a step could cost, which is well above the likely cost, so set it higher than the estimate.
- Claude Opus 5.6 keeps requests for 30 days. Only published paper text is sent.
- A request's text is sent to PubMed Central's search.
