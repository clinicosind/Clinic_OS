"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { COMPLETE, completeMinutes, lengthsFor, percentRead, searchPapers } from "@saarthi/core/domain/research";
import type { ResearchLibrary, ResearchPaper, ResearchRepository, VersionToReview } from "@saarthi/core/store/research-repository";
import type { Specialty } from "@saarthi/core/types";
import { StatusPill, useToast } from "@/src/components/ui/Primitives";
import { ResearchReader } from "@/src/components/views/ResearchReader";
import { ResearchReview } from "@/src/components/views/ResearchReview";
import { T, useLanguage } from "@/src/lib/i18n";
import { useResearchRepository } from "@/src/lib/use-research-repository";
import styles from "./research.module.css";

export function ResearchView() {
  const repo = useResearchRepository();
  return repo && <ResearchScreens repo={repo} />;
}

/** The library, the reader and the review screen, on whichever store it is given. */
export function ResearchScreens({ repo }: { repo: ResearchRepository }) {
  const { t } = useLanguage();
  const [library, setLibrary] = useState<ResearchLibrary | null>(null);
  const [toReview, setToReview] = useState<VersionToReview[]>([]);
  const [error, setError] = useState("");
  const [reading, setReading] = useState<{ paperId: string; minutes: number } | null>(null);
  const [reviewing, setReviewing] = useState<VersionToReview | null>(null);

  const load = useCallback(async () => {
    const loaded = await repo.loadLibrary();
    const waiting = loaded.ok && loaded.data.isReviewer ? await repo.waitingForReview() : null;
    if (loaded.ok) setLibrary(loaded.data);
    if (waiting?.ok) setToReview(waiting.data);
    setError(!loaded.ok ? loaded.error : waiting && !waiting.ok ? waiting.error : "");
  }, [repo]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set only after the database answers
    void load();
  }, [load]);

  const problem = error && (
    <div className="panel error-boundary-card" role="alert">
      <p>{error}</p>
      <button type="button" className="secondary-button" onClick={() => void load()}><T>Try again</T></button>
    </div>
  );
  if (!library) return problem || <div className="panel empty-state tall" role="status">{t("Loading research papers…")}</div>;

  const backToLibrary = () => {
    setReading(null);
    setReviewing(null);
    void load();
  };
  if (reviewing) return <ResearchReview repo={repo} version={reviewing} onDone={backToLibrary} />;
  const paper = library.papers.find((p) => p.id === reading?.paperId);
  if (reading && paper) {
    return (
      <ResearchReader key={`${paper.id}-${reading.minutes}`} repo={repo} paper={paper} minutes={reading.minutes} isReviewer={library.isReviewer}
        onLength={(minutes) => setReading({ paperId: paper.id, minutes })} onBack={backToLibrary} />
    );
  }
  return (
    <>
      {problem}
      {toReview.length > 0 && <ToReview versions={toReview} onOpen={setReviewing} />}
      <Library library={library} onOpen={(paperId, minutes) => setReading({ paperId, minutes })} />
      <Requests repo={repo} library={library} onAsked={load} />
    </>
  );
}

function Library({ library, onOpen }: { library: ResearchLibrary; onOpen: (paperId: string, minutes: number) => void }) {
  const { t } = useLanguage();
  const [search, setSearch] = useState("");
  const [specialty, setSpecialty] = useState<Specialty | null>(null);
  // Here and not in the reader: scrolling while the reader is still open would lose the reading place.
  useLayoutEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, []);
  const found = searchPapers(library.papers, search, specialty);
  const started = library.papers
    .flatMap((paper) => paper.places
      .map((place) => ({ paper, place, percent: percentRead(place.block, place.blocks) }))
      .filter(({ place, percent }) => place.block > 0 && percent < 100)
      .slice(0, 1))
    .sort((a, b) => b.place.updatedAt.localeCompare(a.place.updatedAt))
    .slice(0, 3);

  return (
    <>
      {started.length > 0 && (
        <section className={`panel ${styles.section}`} aria-label={t("Continue reading")}>
          <h2><T>Continue reading</T></h2>
          {started.map(({ paper, place, percent }) => (
            <div key={paper.id} className={styles.row}>
              <div>
                <strong>{paper.title}</strong>
                <small>
                  {place.minutes === COMPLETE ? t("Complete paper") : `${place.minutes} ${t("min")}`} · {percent}% {t("read")}
                </small>
              </div>
              <button type="button" className="primary-button" onClick={() => onOpen(paper.id, place.minutes)}><T>Continue</T></button>
            </div>
          ))}
        </section>
      )}

      <section className={`panel ${styles.section}`} aria-label={t("Research papers")}>
        <div className={styles.search}>
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Search by title, author or journal")} aria-label={t("Search by title, author or journal")} />
          <select value={specialty ?? ""} aria-label={t("Specialty")} onChange={(e) => setSpecialty((e.target.value || null) as Specialty | null)}>
            <option value="">{t("All specialties")}</option>
            <option value="DERMATOLOGY">{t("Dermatology")}</option>
            <option value="ORTHOPAEDICS">{t("Orthopaedics")}</option>
          </select>
        </div>
        {found.length === 0 && (
          <p className="empty-state">
            {library.papers.length === 0 ? t("No papers in the library yet. Ask for one below.") : t("No paper matches your search. You can ask for it below.")}
          </p>
        )}
        {found.map((paper) => <PaperCard key={paper.id} paper={paper} onOpen={(minutes) => onOpen(paper.id, minutes)} />)}
      </section>
    </>
  );
}

function PaperCard({ paper, onOpen }: { paper: ResearchPaper; onOpen: (minutes: number) => void }) {
  const { t } = useLanguage();
  return (
    <article className={styles.paper}>
      <h3>{paper.title}</h3>
      <small>{[paper.authors, paper.journal, paper.year].filter(Boolean).join(" · ")}</small>
      <LengthPicker paper={paper} onPick={onOpen} label={t("How long do you have?")} />
      {paper.versions.length === 0 && (
        <small>
          {lengthsFor(paper.wordCount).length > 0
            ? t("Shorter versions of this paper aren't ready yet.")
            : t("This paper is short, so there is only the complete paper.")}
        </small>
      )}
    </article>
  );
}

export function LengthPicker({ paper, current, onPick, label }: {
  paper: ResearchPaper; current?: number; onPick: (minutes: number) => void; label: string;
}) {
  const { t } = useLanguage();
  return (
    <div className={styles.lengths} role="group" aria-label={`${label} ${paper.title}`}>
      <span>{label}</span>
      {[...paper.versions.map((v) => v.minutes), COMPLETE].map((minutes) => (
        <button type="button" key={minutes} aria-pressed={current === undefined ? undefined : current === minutes} onClick={() => onPick(minutes)}>
          {minutes === COMPLETE ? `${t("Complete paper")} · ${completeMinutes(paper.wordCount)} ${t("min")}` : `${minutes} ${t("min")}`}
        </button>
      ))}
    </div>
  );
}

function ToReview({ versions, onOpen }: { versions: VersionToReview[]; onOpen: (version: VersionToReview) => void }) {
  const { t } = useLanguage();
  return (
    <section className={`panel ${styles.section}`} aria-label={t("Versions to review")}>
      <h2><T>Versions to review</T> ({versions.length})</h2>
      <p>{t("Other people can't see these until you approve them.")}</p>
      {versions.map((version) => (
        <div key={version.id} className={styles.row}>
          <div>
            <strong>{version.paperTitle}</strong>
            <small>{version.minutes} {t("min")}</small>
          </div>
          <button type="button" className="secondary-button" onClick={() => onOpen(version)}><T>Review</T></button>
        </div>
      ))}
    </section>
  );
}

const REQUEST_STATES = {
  WAITING: { label: "Waiting", tone: "warning" },
  ADDED: { label: "Added", tone: "active" },
  LINK_ONLY: { label: "Link only", tone: "lavender" },
  NOT_FOUND: { label: "Not found", tone: "neutral" },
} as const;

function Requests({ repo, library, onAsked }: { repo: ResearchRepository; library: ResearchLibrary; onAsked: () => Promise<void> }) {
  const { t } = useLanguage();
  const { pushToast } = useToast();
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);

  async function ask(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    const saved = await repo.requestPaper(query);
    setSaving(false);
    if (!saved.ok) return pushToast(saved.error, "error");
    setQuery("");
    pushToast(t("Saved. It waits for the next batch."), "success");
    await onAsked();
  }

  return (
    <section className={`panel ${styles.section}`} aria-label={t("Ask for a paper")}>
      <h2><T>Ask for a paper</T></h2>
      <p>{t("Papers are added in batches, not straight away. Don't write anything about a patient here.")}</p>
      <form className={styles.search} onSubmit={(event) => void ask(event)}>
        <input required minLength={5} maxLength={300} value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Title, DOI or link")} aria-label={t("Title, DOI or link")} />
        <button type="submit" className="primary-button" disabled={saving}><T>Ask for it</T></button>
      </form>
      {library.requests.length > 0 && <h3><T>Your requests</T></h3>}
      {library.requests.map((request) => (
        <div key={request.id} className={styles.row}>
          <div>
            <strong>{request.query}</strong>
            {request.state === "LINK_ONLY" && request.linkUrl && (
              <small>
                {t("Its licence doesn't allow a copy here. Read it at the source.")}{" "}
                <a href={request.linkUrl} target="_blank" rel="noopener noreferrer"><T>Open the original</T> ↗</a>
              </small>
            )}
            {request.state === "NOT_FOUND" && <small><T>Try the DOI or the PubMed link.</T></small>}
          </div>
          <StatusPill tone={REQUEST_STATES[request.state].tone}>{REQUEST_STATES[request.state].label}</StatusPill>
        </div>
      ))}
    </section>
  );
}
