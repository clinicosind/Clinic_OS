# Real login, end-to-end test and a better landing page

- **Date:** 2026-12-28
- **Tool and model:** Claude Code, Claude Opus 5.6
- **Branch / PR:** `feat/2026-12-28_dev/real-login-and-landing` into `dev`

## Prompts
1. > I think now I have already integrated Clark Superbase and everything. My complete app is walkable and testable, correct? If it is not, what are the key things that I have to set up next? I think Clark secret key is pending, and next Superbase also I think is pending. So tell me do that, and then after you can remove this enter preview sandbox and all of that. We are not entering any kind of preview sandbox and all. We are actually testing it end to end. So let's have that testing end-to-end flow structure, and you can improve the landing page as well. The landing page does not look as good as it should be. So yeah, tell me what are the things that you need, and you can deploy them on Vercel as well. uh, no, they are not in Vercel. Let me put them in Vercel, and then I will give you a go ahead. getting me a little bit difficult because I have deleted all of the tabs. So can you reopen all the tabs and tell me from where should I be able to log in into each tab, and from which key, which value should I pull, and which value should I enter? Can you help me with that? And then I will do that, please. Can you open all of them in the correct pages, and then I will just copy paste them.
2. Asked who may sign notes, the owner chose: > Doctors and doctor-owners: An owner marked as a doctor can sign too; other administrators can't

## Approach
Tests first. The store's tests now run on the real database rules in memory. The sandbox was removed from the website, and the first login asks about the clinic. The signing rule is a new migration, tested with direct database calls. The landing page is led by a drawn clinic day instead of claims.

## Outcome
See `CHANGELOG.md` and `docs/decisions.md`.

## Handoff
- **Done:** the login path, clinic setup, signing rule, booking times, Hindi dashboard, landing page and browser test.
- **Not verified:** the browser test has not run with real Clerk. It passed in a local rehearsal with stand-ins for Clerk and the Supabase connection. The migration has not run on the live database.
- **Next:** run the migration, then release, then run `docs/END_TO_END_TEST.md` on the live site.
