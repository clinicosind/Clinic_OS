// Puts finished papers and versions in the database. Needs Supabase's secret key, which skips the
// access rules, so it touches only the research tables.
import type { SupabaseClient } from "@supabase/supabase-js";
import { blocksWordCount, lengthsFor } from "@saarthi/core/domain/research";
import type { StoredPaper } from "./pipeline.ts";
import type { State } from "./state.ts";

type Reply = { data: unknown; error: { message: string } | null };
async function done<T>(query: PromiseLike<unknown>): Promise<T> {
  const { data, error } = (await query) as Reply;
  if (error) throw new Error(`The database said: ${error.message}`);
  return data as T;
}

export async function storeLibrary(client: SupabaseClient, papers: StoredPaper[], state: State): Promise<{ papers: number; versions: number }> {
  const added = { papers: 0, versions: 0 };
  for (const paper of papers) {
    let row = await done<{ id: string } | null>(client.from("research_papers").select("id").eq("pmcid", paper.pmcid).maybeSingle());
    if (!row) {
      row = await done<{ id: string }>(client.from("research_papers").insert({
        pmcid: paper.pmcid, doi: paper.doi || null, title: paper.title, authors: paper.authors, journal: paper.journal, published_year: paper.year,
        specialty: paper.specialty, license_code: paper.licenceCode, license_url: paper.licenceLink, source_url: paper.sourceUrl,
        blocks: paper.blocks, word_count: blocksWordCount(paper.blocks),
      }).select("id").single());
      added.papers++;
    }
    const paperId = row.id;
    const existing = await done<{ id: string; minutes: number; review_state: string; reviewed_at: string | null }[]>(
      client.from("research_versions").select("id, minutes, review_state, reviewed_at").eq("paper_id", paperId));
    for (const minutes of lengthsFor(blocksWordCount(paper.blocks))) {
      const version = state.version(paper.pmcid, minutes);
      if (version?.stage !== "passed") continue;
      const old = existing.find((v) => v.minutes === minutes);
      // Approved and waiting versions stay. One a doctor turned down gives way only to a newer one.
      if (old && !(old.review_state === "REJECTED" && Date.parse(version.madeAt) > Date.parse(old.reviewed_at ?? ""))) continue;
      if (old) await done(client.from("research_versions").delete().eq("id", old.id));
      await done(client.from("research_versions").insert({
        paper_id: paperId, minutes, blocks: version.blocks, word_count: blocksWordCount(version.blocks), model: version.model, prompt_version: version.promptVersion,
      }));
      added.versions++;
    }
  }
  return added;
}
