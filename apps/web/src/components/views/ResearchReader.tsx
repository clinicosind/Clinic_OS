"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { COMPLETE, percentRead, type ResearchBlock } from "@saarthi/core/domain/research";
import type { OpenedText, ResearchPaper, ResearchRepository } from "@saarthi/core/store/research-repository";
import { StatusPill } from "@/src/components/ui/Primitives";
import { ReviewDecision } from "@/src/components/views/ResearchReview";
import { LengthPicker } from "@/src/components/views/ResearchView";
import { T, useLanguage } from "@/src/lib/i18n";
import styles from "./research.module.css";

export function PaperText({ blocks }: { blocks: ResearchBlock[] }) {
  return blocks.map((block, i) => {
    const place = { "data-block": i };
    if (block.kind === "heading") return <h3 key={i} {...place}>{block.text}</h3>;
    if (block.kind === "bullet") return <p key={i} {...place} className={styles.bullet}>{block.text}</p>;
    if (block.kind === "caption") return <p key={i} {...place} className={styles.caption}>{block.text}</p>;
    if (block.kind === "table") {
      const [head = [], ...rows] = block.rows ?? [];
      return (
        <div key={i} {...place} className={styles.table} tabIndex={0} role="region" aria-label={block.text}>
          <table>
            <caption>{block.text}</caption>
            <thead><tr>{head.map((cell, x) => <th key={x} scope="col">{cell}</th>)}</tr></thead>
            <tbody>{rows.map((row, y) => <tr key={y}>{row.map((cell, x) => <td key={x}>{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    }
    return <p key={i} {...place}>{block.text}</p>;
  });
}

type Props = { repo: ResearchRepository; paper: ResearchPaper; minutes: number; isReviewer: boolean; onLength: (minutes: number) => void; onBack: () => void };

export function ResearchReader(props: Props) {
  const { repo, paper, minutes, onBack } = props;
  const { t } = useLanguage();
  const [opened, setOpened] = useState<OpenedText | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    void repo.open(paper.id, minutes).then((res) => {
      if (!current) return;
      if (res.ok) setOpened(res.data);
      else setError(res.error);
    });
    return () => { current = false; };
  }, [minutes, paper.id, repo]);

  if (opened) return <OpenText {...props} opened={opened} />;
  return (
    <div className="panel empty-state tall" role={error ? "alert" : "status"}>
      <p>{error || t("Opening…")}</p>
      {error && <button type="button" className="secondary-button" onClick={onBack}><T>Back to the library</T></button>}
    </div>
  );
}

/** The line, in pixels from the top of the window, that counts as "where I am reading". */
const READING_LINE = 150;

function OpenText({ repo, paper, minutes, isReviewer, onLength, onBack, opened }: Props & { opened: OpenedText }) {
  const { t } = useLanguage();
  const text = useRef<HTMLDivElement>(null);
  const [block, setBlock] = useState(opened.place);
  const [unsaved, setUnsaved] = useState(false);
  const saved = useRef(opened.place);
  const latest = useRef(opened.place);

  const save = useCallback(async () => {
    const place = latest.current;
    if (place === saved.current) return;
    saved.current = place;
    const res = await repo.savePlace(paper.id, minutes, place);
    if (!res.ok) saved.current = -1; // Try again at the next chance.
    setUnsaved(!res.ok);
  }, [minutes, paper.id, repo]);

  // Back to the same piece of text, wherever that is on this screen.
  useLayoutEffect(() => {
    if (opened.place > 0) text.current?.querySelector(`[data-block="${opened.place}"]`)?.scrollIntoView({ behavior: "instant" });
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [opened.place]);

  useEffect(() => {
    const root = text.current;
    if (!root) return;
    const startedAt = root.getBoundingClientRect().top;
    let moved = false;
    let timer: number | undefined;

    function follow() {
      // Going back to the saved place also scrolls. That isn't reading, so it must not change it.
      if (!moved && Math.abs(root!.getBoundingClientRect().top - startedAt) < 5) return;
      moved = true;
      const pieces = [...root!.querySelectorAll("[data-block]")];
      const atEnd = root!.getBoundingClientRect().bottom <= window.innerHeight;
      const here = atEnd ? pieces.length - 1 : pieces.findLastIndex((piece) => piece.getBoundingClientRect().top <= READING_LINE);
      latest.current = Math.max(0, here);
      setBlock(latest.current);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void save(), 800);
    }
    const leaving = () => { if (document.visibilityState === "hidden") void save(); };
    window.addEventListener("scroll", follow, { capture: true, passive: true });
    document.addEventListener("visibilitychange", leaving);
    return () => {
      window.removeEventListener("scroll", follow, { capture: true });
      document.removeEventListener("visibilitychange", leaving);
      window.clearTimeout(timer);
      void save();
    };
  }, [save]);

  const percent = percentRead(block, opened.blocks.length);
  const isSummary = minutes !== COMPLETE;
  return (
    <article className={`panel ${styles.reader}`}>
      <div className={styles.bar}>
        <button type="button" className="secondary-button" onClick={() => void save().then(onBack)}>← <T>Back to the library</T></button>
        <span>{percent}% {t("read")}</span>
        <progress max={100} value={percent} aria-label={`${percent}% ${t("read")}`} />
      </div>

      <header>
        <h2>{paper.title}</h2>
        <small>{[paper.authors, paper.journal, paper.year].filter(Boolean).join(" · ")}</small>
        <LengthPicker paper={paper} current={minutes} label={t("How long do you have?")} onPick={(next) => { if (next !== minutes) void save().then(() => onLength(next)); }} />
        {isSummary && (
          <div className={styles.notice}>
            <StatusPill tone="warning">AI summary</StatusPill>
            <p><T>Shortened by AI and approved by a doctor. It can still contain mistakes, so check the original before acting on a dose or result.</T></p>
            <small>
              {opened.reviewedByName && <><T>Approved by</T> {opened.reviewedByName} · </>}
              {opened.model} · {new Date(opened.madeAt ?? "").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}
            </small>
          </div>
        )}
        <p><a href={paper.sourceUrl} target="_blank" rel="noopener noreferrer"><T>Open the original</T> ↗</a></p>
      </header>

      {unsaved && <p className={styles.notice} role="status">{t("Your place isn't being saved right now.")}</p>}
      {opened.place > 0 && (
        <div className={styles.resumed} role="status">
          <T>You are back where you stopped.</T>
          <button type="button" className="text-button" onClick={() => window.scrollTo({ top: 0, behavior: "instant" })}><T>Start again</T></button>
        </div>
      )}
      <div ref={text} className={styles.text} lang="en"><PaperText blocks={opened.blocks} /></div>

      <footer>
        <small>
          {paper.title}. {paper.authors}. {paper.journal} {paper.year}. <T>Licence</T>:{" "}
          <a href={paper.licenceUrl} target="_blank" rel="noopener noreferrer">{paper.licenceCode}</a>.{" "}
          {isSummary ? t("Shortened from the original.") : t("Text only: figures are in the original.")}
        </small>
        {isReviewer && opened.versionId && (
          <section aria-label={t("Found a mistake?")}>
            <h3><T>Found a mistake?</T></h3>
            <ReviewDecision repo={repo} versionId={opened.versionId} onDone={onBack} />
          </section>
        )}
      </footer>
    </article>
  );
}
