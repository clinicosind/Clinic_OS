// Finds and fetches openly licensed papers from PubMed Central, using only the services it allows
// for automated use: E-utilities to search, the PMC Cloud Service to fetch. Neither needs a key.
import { blocksWordCount, isReusableLicence, paperIdentifier } from "@saarthi/core/domain/research";
import type { Specialty } from "@saarthi/core/types";
import { parsePaper } from "./jats.ts";
import type { StoredPaper } from "./pipeline.ts";

const CLOUD = "https://pmc-oa-opendata.s3.amazonaws.com";
const SEARCH = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi";
const READABLE = new Set(["research-article", "review-article", "systematic-review", "case-report", "brief-report"]);
export const paperPage = (pmcid: string) => `https://pmc.ncbi.nlm.nih.gov/articles/${pmcid}/`;

let nextCall = 0;
/** At most two calls a second, below PubMed Central's limit of three. */
async function get(url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const wait = nextCall - Date.now();
    nextCall = Math.max(Date.now(), nextCall) + 500;
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const res = await fetch(url, { headers: { "User-Agent": "clinic-research-library" }, signal: AbortSignal.timeout(60_000) }).catch((e: Error) => e);
    if (res instanceof Response && res.ok) return res;
    const reason = res instanceof Response ? `answered ${res.status}` : res.message;
    if (attempt === 3 || (res instanceof Response && res.status < 500 && res.status !== 429)) throw new Error(`PubMed Central ${reason}.`);
    nextCall = Date.now() + attempt * 2000;
  }
}

async function search(term: string, max: number): Promise<string[]> {
  const query = new URLSearchParams({ db: "pmc", retmode: "json", sort: "relevance", retmax: String(max), tool: "clinic-research-library", term });
  const reply = (await (await get(`${SEARCH}?${query}`)).json()) as { esearchresult?: { idlist?: string[]; errorlist?: unknown } };
  if (reply.esearchresult?.errorlist) return [];
  return (reply.esearchresult?.idlist ?? []).map((id) => `PMC${id}`);
}

const quoted = (text: string) => `"${text.replace(/["[\]()]/g, " ").replace(/\s+/g, " ").trim()}"`;

/** Recent, openly licensed papers in English on a topic. */
export function findByTopic(topic: string, max: number): Promise<string[]> {
  const words = topic.replace(/["[\]()]/g, " ").trim();
  return search(`(${words}) AND ("cc by license"[filter] OR "cc0 license"[filter]) AND english[lang] AND "last 5 years"[pdat]`, max);
}

/** The one paper a doctor asked for, or null when it isn't clear which one that is. */
export async function findRequested(request: string): Promise<string | null> {
  const { kind, value } = paperIdentifier(request);
  if (kind === "pmcid") return value;
  const field = kind === "doi" ? "doi" : kind === "pmid" ? "pmid" : "title";
  const found = await search(`${quoted(value)}[${field}]`, 2);
  return found.length === 1 ? found[0] : null;
}

type Details = { version: number; license_code: string | null; is_retracted: boolean; doi?: string; title: string };

async function details(pmcid: string): Promise<{ key: string; info: Details } | null> {
  const list = await (await get(`${CLOUD}/?list-type=2&prefix=${pmcid}.&delimiter=/`)).text();
  const versions = [...list.matchAll(/<Prefix>PMC\d+\.(\d+)\/<\/Prefix>/g)].map((m) => Number(m[1]));
  if (!versions.length) return null;
  const key = `${pmcid}.${Math.max(...versions)}`;
  return { key, info: (await (await get(`${CLOUD}/${key}/${key}.json`)).json()) as Details };
}

export async function isRetracted(pmcid: string): Promise<boolean> {
  return (await details(pmcid))?.info.is_retracted === true;
}

export type Fetched = { ok: true; paper: StoredPaper } | { ok: false; pmcid: string; reason: string };

export async function fetchPaper(pmcid: string, specialty: Specialty): Promise<Fetched> {
  const no = (reason: string): Fetched => ({ ok: false, pmcid, reason });
  const found = await details(pmcid);
  if (!found) return no("not in the open access collection, so link only");
  if (found.info.is_retracted) return no("retracted");
  if (found.info.license_code !== "CC BY" && found.info.license_code !== "CC0") return no(`licence is ${found.info.license_code ?? "not stated"}, so link only`);
  let parsed;
  try {
    parsed = parsePaper(await (await get(`${CLOUD}/${found.key}/${found.key}.xml`)).text());
  } catch (cause) {
    return no((cause as Error).message);
  }
  if (!isReusableLicence(found.info.license_code, parsed.licenceLink)) return no("the licence inside the paper doesn't match, so link only");
  if (!READABLE.has(parsed.articleType)) return no(`it is a ${parsed.articleType || "document of unknown kind"}`);
  if (blocksWordCount(parsed.blocks) < 800) return no("the full text isn't there");
  return {
    ok: true,
    paper: {
      pmcid, doi: found.info.doi ?? "", title: parsed.title, authors: parsed.authors || "Authors not listed", journal: parsed.journal, year: parsed.year, specialty,
      licenceCode: found.info.license_code, licenceLink: parsed.licenceLink, sourceUrl: paperPage(pmcid), blocks: parsed.blocks,
    },
  };
}
