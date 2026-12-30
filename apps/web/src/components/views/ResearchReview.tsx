"use client";

import { useLayoutEffect, useState } from "react";
import type { ResearchRepository, VersionToReview } from "@saarthi/core/store/research-repository";
import { useToast } from "@/src/components/ui/Primitives";
import { PaperText } from "@/src/components/views/ResearchReader";
import { T, useLanguage } from "@/src/lib/i18n";
import styles from "./research.module.css";

export function ResearchReview({ repo, version, onDone }: { repo: ResearchRepository; version: VersionToReview; onDone: () => void }) {
  const { t } = useLanguage();
  useLayoutEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, []);

  return (
    <article className={`panel ${styles.reader}`}>
      <button type="button" className="secondary-button" onClick={onDone}>← <T>Back to the library</T></button>
      <header>
        <h2>{version.paperTitle}</h2>
        <small>{version.minutes} {t("min")} · {version.model}</small>
        <p className={styles.notice}><T>Compare this with the original paper, above all the doses, numbers, harms and limitations.</T></p>
        <p><a href={version.sourceUrl} target="_blank" rel="noopener noreferrer"><T>Open the original</T> ↗</a></p>
      </header>
      <div className={styles.text} lang="en"><PaperText blocks={version.blocks} /></div>
      <footer><ReviewDecision repo={repo} versionId={version.id} canApprove onDone={onDone} /></footer>
    </article>
  );
}

/** Approve a version, or hide it from everyone with a reason. Also used on one that was already approved. */
export function ReviewDecision({ repo, versionId, canApprove = false, onDone }: {
  repo: ResearchRepository; versionId: string; canApprove?: boolean; onDone: () => void;
}) {
  const { t } = useLanguage();
  const { pushToast } = useToast();
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  async function decide(approve: boolean) {
    setSaving(true);
    const res = await repo.review(versionId, approve, reason);
    setSaving(false);
    if (!res.ok) return pushToast(res.error, "error");
    pushToast(approve ? t("Approved. Everyone with access can read it now.") : t("Turned down. Nobody else will see it."), "success");
    onDone();
  }

  return (
    <div className={styles.decide}>
      {canApprove && <button type="button" className="primary-button" disabled={saving} onClick={() => void decide(true)}><T>Approve for everyone</T></button>}
      <label>
        <span><T>What is wrong with it?</T></span>
        <input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
      </label>
      <button type="button" className="secondary-button" disabled={saving || !reason.trim()} onClick={() => void decide(false)}>
        {canApprove ? t("Turn down") : t("Hide this version")}
      </button>
    </div>
  );
}
