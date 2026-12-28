# Research papers: plan

**Status:** agreed by the owner on 2026-12-28. Tables, batch job and website screens are built; no AI version has been made yet and nothing is on the live site. ✅ = checked on that date. ⚠️ = an estimate or assumption still to test.

## What it does
A doctor finds a paper, picks 5, 10, 15, 20 or 30 minutes or the complete paper, and reads a version of that length. The app brings them back to where they stopped. Every version is made beforehand by one batch job. Opening a paper only reads the stored copy; no AI runs then.

It sits directly below the Policy assistant in the menu. Website first; the phone app later, on the same tables and `packages/core` rules.

## Who can open it
- **While it is being built:** every signed-in member of a clinic, receptionists included.
- **Before it counts as finished (must do):** doctors only, by the same rule as signing notes: the Doctor role, or an owner who marked themselves as a doctor.
- **How:** every database rule for this feature calls one function, `can_read_research()`. Switching to doctors only means one small migration that replaces that function, and the matching `canReadResearch()` in `packages/core/src/domain/permissions.ts`, which hides the menu item. Tests cover both settings.

## Which papers
- **Source:** the PubMed Central (PMC) Open Access Subset, through the PMC Cloud Service, one of the few services where automated retrieval is allowed. ✅ [PMC developer page](https://pmc.ncbi.nlm.nih.gov/tools/developers/), [Cloud Service](https://pmc.ncbi.nlm.nih.gov/tools/pmcaws/). Its file layout changed in August 2026, so older examples no longer work.
- **Licences:** only CC BY and CC0. CC BY allows adapting and commercial use with credit, a licence link and a note of changes. ✅ [CC BY](https://creativecommons.org/licenses/by/4.0/)
- **Link only, no stored text or versions:** no-derivatives licences, because a changed version can't be shared ([CC BY-ND](https://creativecommons.org/licenses/by-nd/4.0/) ✅); non-commercial ones, because Saarthi may charge; share-alike and unclear ones, to keep it simple.
- **Supply:** PMC lists about 44,600 CC BY skin papers and 12,600 bone and joint papers from 2022 to 2026. ✅
- Each paper keeps its licence, authors, journal, date, DOI and source link. PMC marks retracted papers; those are never added, and each run that stores papers rechecks earlier ones and hides any since retracted.
- Figures can belong to someone else, so the first release shows captions and links to the original. Tables are kept in the complete paper.

## Asking for a paper
Search covers the title, authors and journal of stored papers. If a paper is missing, the doctor gives its title, DOI or link, and it waits for the next batch run. The request then shows as added, or as link only with the reason. The form says not to enter patient details.

## Length
- 200 words a minute ⚠️, so 1,000, 2,000, 3,000, 4,000 and 6,000 words. Each version must be within 15% of its target.
- A length is offered only when it is at most 80% of the paper. A paper that takes 18 minutes in full gets 5 and 10 minute versions and the complete paper, never a padded 30.

## Trust
1. Every version says "AI summary", names the model and date, and links to the original.
2. The prompt requires study type, size, main results with their uncertainty, doses, side effects, limitations and funding, and forbids advice that isn't in the paper.
3. A code check: every number in a version must appear in the paper.
4. A second AI pass compares the version with the paper for changed meaning, missing limitations and overclaiming.
5. A version that fails either check is not shown.
6. A doctor then approves each version before others see it, and can hide one later if they find a mistake. Papers are shared by all clinics and anyone can open a clinic and call themselves a doctor, so approving needs both a doctor and a place on a short list kept by hand (`research_reviewers`).

These checks reduce mistakes; they can't rule them out.

## The batch job
`scripts/research/` ([how to run it](../scripts/research/README.md)), run by hand on the owner's computer.
- Steps: find papers, check licences, make versions, check them, store them. Each step saves its result, so a rerun skips finished work and a failed run continues.
- The default is a dry run that spends nothing: it lists the papers, licences, versions and estimated cost. Spending needs an explicit flag and a maximum amount.
- Only paper text goes to the AI provider. The job never reads clinic tables.
- The AI key and the database's secret key live in a git-ignored `.env` file.

**Cost ⚠️** for a 5,000-word paper with four versions and the checks: about 82,000 tokens in and 33,000 out. At Claude batch prices ✅ ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)):

| Model | Batch price per million, in / out | Per paper | 100 papers |
|---|---|---|---|
| Claude Opus 5.6 | $2 / $10 | about $0.50 | about $50 |
| Claude Sonnet 5.6 | $1 / $5 | about $0.25 | about $25 |

A trial of three papers comes first, to replace these estimates with measured costs.

## Data
| Table | Holds | Who reads | Who writes |
|---|---|---|---|
| `research_papers` | Title, authors, licence, source, full text in blocks | Anyone allowed by `can_read_research()` | Batch job |
| `research_versions` | Minutes, text in blocks, word count, model, review state | Same, only approved versions; reviewers also see waiting ones | Batch job; reviewers set the review state |
| `research_reviewers` | The doctors who may approve | Nobody in the app | By hand in Supabase |
| `research_requests` | What was asked for, and its state | The person who asked | They add; the batch job updates the state |
| `research_positions` | Person, paper, version, block | Only that person | Only that person |

Papers are shared by all clinics. The place is saved as a numbered block of text, not pixels, so it works on any screen size. If a version is made again, reading it starts from the beginning.

## What is left
See `TODO.md`: apply the migration, name a reviewer, the three-paper trial, then doctors only.

Later: a phone screen, and Hindi versions (the buttons are in Hindi already; paper text is English). The library loads the newest 1,000 papers and approved versions, so it needs paging before it holds a few hundred papers.
