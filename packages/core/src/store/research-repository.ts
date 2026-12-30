import type { SupabaseClient } from "@supabase/supabase-js";
import { COMPLETE, nearestPlace, type ReadingMinutes, type ResearchBlock } from "../domain/research.ts";
import type { ActionResult, Specialty } from "../types.ts";

export type ResearchPaper = {
  id: string;
  title: string;
  authors: string;
  journal: string;
  year: number | null;
  specialty: Specialty;
  licenceCode: string;
  licenceUrl: string;
  sourceUrl: string;
  wordCount: number;
  /** Approved shorter versions, shortest first. The complete paper is always there. */
  versions: { minutes: ReadingMinutes; wordCount: number }[];
  /** Where this person stopped, newest first. minutes 0 is the complete paper. */
  places: { minutes: number; block: number; blocks: number; updatedAt: string }[];
};

export type ResearchRequest = {
  id: string;
  query: string;
  state: "WAITING" | "ADDED" | "LINK_ONLY" | "NOT_FOUND";
  paperId: string | null;
  linkUrl: string | null;
  createdAt: string;
};

export type ResearchLibrary = { papers: ResearchPaper[]; requests: ResearchRequest[]; isReviewer: boolean };

export type OpenedText = {
  /** Null for the complete paper. */
  versionId: string | null;
  blocks: ResearchBlock[];
  place: number;
  /** Null for the complete paper, which no AI has touched. */
  model: string | null;
  madeAt: string | null;
  reviewedByName: string | null;
};

export type VersionToReview = {
  id: string;
  paperId: string;
  paperTitle: string;
  sourceUrl: string;
  minutes: ReadingMinutes;
  model: string;
  blocks: ResearchBlock[];
};

export type ResearchRepository = {
  loadLibrary(): Promise<ActionResult<ResearchLibrary>>;
  open(paperId: string, minutes: number): Promise<ActionResult<OpenedText>>;
  savePlace(paperId: string, minutes: number, block: number): Promise<ActionResult<number>>;
  requestPaper(query: string): Promise<ActionResult<ResearchRequest>>;
  waitingForReview(): Promise<ActionResult<VersionToReview[]>>;
  review(versionId: string, approve: boolean, note: string): Promise<ActionResult<boolean>>;
};

const PAPER_COLUMNS =
  "id, title, authors, journal, published_year, specialty, license_code, license_url, source_url, word_count";

type Row = Record<string, never> & { [key: string]: unknown };
type Reply = { data: unknown; error: { message: string; code?: string } | null };

function failed(error: { message: string; code?: string }, fallback: string): { ok: false; error: string; code?: string } {
  if (["42P01", "42883", "PGRST202", "PGRST205"].includes(error.code ?? "")) {
    return { ok: false, code: "NOT_SET_UP", error: "Research papers aren't set up yet." };
  }
  // Our own database messages look like "TOO_MANY: You already have 20 papers waiting."
  const own = error.message.match(/^([A-Z_]+): (.+)$/);
  return own ? { ok: false, code: own[1], error: own[2] } : { ok: false, error: fallback };
}

const toRequest = (row: Row): ResearchRequest => ({
  id: String(row.id),
  query: String(row.query),
  state: row.state as ResearchRequest["state"],
  paperId: (row.paper_id as string | null) ?? null,
  linkUrl: (row.link_url as string | null) ?? null,
  createdAt: String(row.created_at),
});

/** Research papers on Supabase. Separate from the clinic's store, because it holds no patient data. */
export function createResearchRepository(client: SupabaseClient): ResearchRepository {
  return {
    async loadLibrary() {
      const [papers, versions, places, requests, reviewer] = (await Promise.all([
        client.from("research_papers").select(PAPER_COLUMNS).order("created_at", { ascending: false }).limit(1000),
        client.from("research_versions").select("paper_id, minutes, word_count").eq("review_state", "APPROVED").order("minutes").limit(1000),
        client.rpc("my_research_places", {}),
        client.from("research_requests").select("*").order("created_at", { ascending: false }).limit(50),
        client.rpc("is_research_reviewer", {}),
      ])) as Reply[];
      const problem = [papers, versions, places, requests, reviewer].find((reply) => reply.error)?.error;
      if (problem) return failed(problem, "Couldn't load the research papers. Try again.");

      const mine = (places.data ?? []) as Row[];
      return {
        ok: true,
        data: {
          isReviewer: reviewer.data === true,
          requests: ((requests.data ?? []) as Row[]).map(toRequest),
          papers: ((papers.data ?? []) as Row[]).map((row) => ({
            id: String(row.id),
            title: String(row.title),
            authors: String(row.authors),
            journal: String(row.journal),
            year: (row.published_year as number | null) ?? null,
            specialty: row.specialty as Specialty,
            licenceCode: String(row.license_code),
            licenceUrl: String(row.license_url),
            sourceUrl: String(row.source_url),
            wordCount: Number(row.word_count),
            versions: ((versions.data ?? []) as Row[])
              .filter((v) => v.paper_id === row.id)
              .map((v) => ({ minutes: v.minutes as ReadingMinutes, wordCount: Number(v.word_count) })),
            places: mine
              .filter((place) => place.paper_id === row.id)
              .map((place) => ({
                minutes: Number(place.minutes), block: Number(place.block),
                blocks: Number(place.blocks), updatedAt: String(place.updated_at),
              })),
          })),
        },
      };
    },

    async open(paperId, minutes) {
      const text = minutes === COMPLETE
        ? client.from("research_papers").select("blocks").eq("id", paperId).maybeSingle()
        : client.from("research_versions").select("id, blocks, model, created_at, reviewed_by_name")
            .eq("paper_id", paperId).eq("minutes", minutes).eq("review_state", "APPROVED").maybeSingle();
      const [found, place] = (await Promise.all([
        text,
        client.from("research_positions").select("block").eq("paper_id", paperId).eq("minutes", minutes).maybeSingle(),
      ])) as Reply[];
      const problem = found.error ?? place.error;
      if (problem) return failed(problem, "Couldn't open this paper. Try again.");
      if (!found.data) return { ok: false, code: "NOT_FOUND", error: "This version is no longer available." };
      const row = found.data as Row;
      const blocks = row.blocks as unknown as ResearchBlock[];
      return {
        ok: true,
        data: {
          blocks,
          place: nearestPlace(Number((place.data as Row | null)?.block ?? 0), blocks.length),
          versionId: minutes === COMPLETE ? null : String(row.id),
          model: minutes === COMPLETE ? null : String(row.model),
          madeAt: minutes === COMPLETE ? null : String(row.created_at),
          reviewedByName: minutes === COMPLETE ? null : String(row.reviewed_by_name ?? ""),
        },
      };
    },

    async savePlace(paperId, minutes, block) {
      const { error } = await client.rpc("save_research_place", { p_paper_id: paperId, p_minutes: minutes, p_block: block });
      return error ? failed(error, "Your place wasn't saved.") : { ok: true, data: block };
    },

    async requestPaper(query) {
      const { data, error } = await client.rpc("request_research_paper", { p_query: query });
      if (error || !data) return failed(error ?? { message: "" }, "Your request wasn't saved. Try again.");
      return { ok: true, data: toRequest(data as Row) };
    },

    async waitingForReview() {
      const [versions, papers] = (await Promise.all([
        client.from("research_versions").select("id, paper_id, minutes, model, blocks").eq("review_state", "WAITING").order("created_at").limit(20),
        client.from("research_papers").select("id, title, source_url").limit(1000),
      ])) as Reply[];
      const problem = versions.error ?? papers.error;
      if (problem) return failed(problem, "Couldn't load the versions to review. Try again.");
      const byId = new Map(((papers.data ?? []) as Row[]).map((row) => [row.id as unknown, row]));
      return {
        ok: true,
        data: ((versions.data ?? []) as Row[]).map((row) => ({
          id: String(row.id),
          paperId: String(row.paper_id),
          paperTitle: String(byId.get(row.paper_id)?.title ?? ""),
          sourceUrl: String(byId.get(row.paper_id)?.source_url ?? ""),
          minutes: row.minutes as ReadingMinutes,
          model: String(row.model),
          blocks: row.blocks as unknown as ResearchBlock[],
        })),
      };
    },

    async review(versionId, approve, note) {
      const { error } = await client.rpc("review_research_version", { p_version_id: versionId, p_approve: approve, p_note: note });
      return error ? failed(error, "Your decision wasn't saved. Try again.") : { ok: true, data: approve };
    },
  };
}
