// The research papers batch job. Without --spend it is a free dry run. How to use it: scripts/research/README.md
import path from "node:path";
import { parseArgs } from "node:util";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { blocksWordCount, completeMinutes, lengthsFor } from "@saarthi/core/domain/research";
import type { Specialty } from "@saarthi/core/types";
import { claude } from "./claude.ts";
import { estimate, isModel, makeVersions, planVersions, type StoredPaper } from "./pipeline.ts";
import { fetchPaper, findByTopic, findRequested, isRetracted, paperPage } from "./pmc.ts";
import { fileState } from "./state.ts";
import { storeLibrary } from "./store.ts";

const { values: opt } = parseArgs({
  options: {
    topic: { type: "string" },
    papers: { type: "string" },
    requests: { type: "boolean", default: false },
    specialty: { type: "string", default: "DERMATOLOGY" },
    max: { type: "string", default: "3" },
    model: { type: "string", default: "claude-opus-5-6" },
    spend: { type: "boolean", default: false },
    "max-usd": { type: "string" },
    "retry-failed": { type: "boolean", default: false },
    store: { type: "boolean", default: false },
  },
});
const stop = (message: string): never => { console.error(message); process.exit(1); };
const say = (line = "") => console.log(line);
const money = (usd: number) => `$${usd.toFixed(2)}`;

const specialty = opt.specialty as Specialty;
if (specialty !== "DERMATOLOGY" && specialty !== "ORTHOPAEDICS") stop("--specialty must be DERMATOLOGY or ORTHOPAEDICS.");
const max = Number(opt.max);
if (!Number.isInteger(max) || max < 1 || max > 100) stop("--max must be a whole number from 1 to 100.");
const model = isModel(opt.model) ? opt.model : stop("--model must be claude-opus-5-6 or claude-sonnet-5-6.");
const maxUsd = Number(opt["max-usd"]);
if (opt.spend && !(maxUsd > 0)) stop("--spend needs --max-usd, the most this run may cost. For example: --spend --max-usd 5");

const state = fileState(path.resolve(import.meta.dirname, "../../work/research"));

function database(): SupabaseClient {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return stop("--requests and --store need SUPABASE_URL and SUPABASE_SECRET_KEY in scripts/research/.env.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
const db = opt.requests || opt.store ? database() : null;
async function ask<T>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query;
  if (error) stop(`The database said: ${error.message}`);
  return data as T;
}

// 1. Which papers. Free.
type Wanted = { id: string; query: string; pmcid: string | null };
const requested: Wanted[] = [];
if (opt.requests && db) {
  const rows = await ask<{ id: string; query: string }[]>(db.from("research_requests").select("id, query").eq("state", "WAITING").order("created_at").limit(max));
  for (const row of rows) requested.push({ ...row, pmcid: await findRequested(row.query) });
}
const named = (opt.papers ?? "").split(",").map((id) => id.trim().toUpperCase()).filter(Boolean);
for (const id of named) if (!/^PMC\d+$/.test(id)) stop(`${id} is not a PMC number such as PMC1234567.`);
// A batch that was already paid for is always finished, whatever papers this run asks for.
const unfinished = (state.openBatch()?.requestIds ?? []).map((id) => id.split("-")[0]);
const ids = new Set([...unfinished, ...named, ...requested.flatMap((r) => r.pmcid ?? []), ...(opt.topic ? await findByTopic(opt.topic, max) : [])]);
if (!ids.size && !requested.length) stop("Nothing to do. Give --topic \"acne\", --papers PMC123,PMC456 or --requests. See scripts/research/README.md.");

const papers: StoredPaper[] = [];
const refused = new Map<string, string>();
for (const id of ids) {
  let paper = state.paper<StoredPaper>(id);
  if (!paper) {
    const got = await fetchPaper(id, specialty);
    if (!got.ok) { refused.set(id, got.reason); continue; }
    paper = got.paper;
    state.savePaper(id, paper);
  }
  papers.push(paper);
}

say(`\nPapers to use: ${papers.length}`);
for (const p of papers) {
  const count = blocksWordCount(p.blocks);
  say(`- ${p.pmcid}  ${p.title}`);
  say(`    ${p.licenceCode} · ${p.year ?? "no year"} · ${count} words, ${completeMinutes(count)} min in full · versions: ${lengthsFor(count).join(", ") || "none, it is short already"}`);
}
if (refused.size) say(`\nLeft out: ${refused.size}`);
for (const [id, reason] of refused) say(`- ${id}: ${reason}`);
for (const r of requested) if (!r.pmcid) say(`- A request matched no single paper: "${r.query}"`);

// 2. Make the versions. Costs money, so only with --spend.
if (opt["retry-failed"]) {
  for (const p of papers) for (const minutes of lengthsFor(blocksWordCount(p.blocks))) {
    const v = state.version(p.pmcid, minutes);
    if (v?.stage === "failed") state.saveVersion({ ...v, stage: "write", attempts: 0 });
  }
}
const plan = planVersions(papers, state);
const cost = estimate(papers, plan, model);
say(`\nVersions still to make: ${plan.length} with ${model}. Likely cost ${money(cost.likely)}; it can't be more than ${money(cost.most)}.`);
if (!opt.spend) {
  say("This was a dry run: nothing was sent to an AI and nothing was spent.");
} else if (plan.length) {
  const made = await makeVersions({ papers, ai: claude(model), state, maxUsd, log: say });
  say(`\nPassed the checks: ${made.passed.length}. Given up: ${made.failed.length}. Spent in this run: ${money(made.spentUsd)}.`);
  for (const v of made.failed) say(`- ${v.pmcid}, ${v.minutes} min: ${v.problems.join(" ")}`);
}

// 3. Put them in the database, answer the requests, and hide anything retracted since.
if (opt.store && db) {
  const added = await storeLibrary(db, papers, state);
  say(`\nAdded to the database: ${added.papers} papers and ${added.versions} versions. A doctor on the reviewer list must approve each version before others see it.`);

  for (const r of requested) {
    const paper = r.pmcid && papers.find((p) => p.pmcid === r.pmcid);
    const row = paper ? await ask<{ id: string }>(db.from("research_papers").select("id").eq("pmcid", r.pmcid).single()) : null;
    const outcome = row ? { state: "ADDED", paper_id: row.id } : r.pmcid ? { state: "LINK_ONLY", link_url: paperPage(r.pmcid) } : { state: "NOT_FOUND" };
    await ask(db.from("research_requests").update({ ...outcome, resolved_at: new Date().toISOString() }).eq("id", r.id));
  }

  const stored = await ask<{ id: string; pmcid: string }[]>(db.from("research_papers").select("id, pmcid").is("withdrawn_at", null).limit(1000));
  for (const row of stored) {
    if (!(await isRetracted(row.pmcid))) continue;
    await ask(db.from("research_papers").update({ withdrawn_at: new Date().toISOString(), withdrawn_reason: "Retracted" }).eq("id", row.id));
    say(`Hidden because it was retracted: ${row.pmcid}`);
  }
}
