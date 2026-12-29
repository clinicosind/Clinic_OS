"use client";

import { useState } from "react";
import { nextSessionOn } from "@saarthi/core/domain/courses";
import { formatIstShortDate, getIstDateKey } from "@saarthi/core/domain/ist-time";
import { canBill } from "@saarthi/core/domain/permissions";
import type { CourseChange } from "@saarthi/core/store/clinic-repository";
import type { Patient } from "@saarthi/core/types";
import { StatusPill, useToast } from "@/src/components/ui/Primitives";
import { T, useLanguage } from "@/src/lib/i18n";
import { useClinicStore } from "@/src/lib/store/ClinicStoreProvider";

/** A patient's courses, such as six laser sessions, with the next one due. */
export function CoursePanel({ patient }: { patient: Patient }) {
  const { actor, courses, startCourse, changeCourse } = useClinicStore();
  const { pushToast } = useToast();
  const { t } = useLanguage();
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const own = courses.filter((c) => c.patientId === patient.id);
  const mayChange = canBill(actor.role, actor.isOwner);

  async function change(id: string, what: CourseChange, done: string) {
    setBusy(true);
    const res = await changeCourse(id, what);
    setBusy(false);
    pushToast(res.ok ? t(done) : res.error, res.ok ? "success" : "error");
  }

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    const res = await startCourse({
      patientId: patient.id, name: String(form.get("name")), totalSessions: Number(form.get("total")),
      gapDays: Number(form.get("gap")), startsOn: String(form.get("starts")),
    });
    setBusy(false);
    if (res.ok) setAdding(false);
    pushToast(res.ok ? t("Course saved.") : res.error, res.ok ? "success" : "error");
  }

  return (
    <section>
      <p className="eyebrow"><T>Treatment courses</T></p>
      <div className="timeline-list">
        {own.length === 0 && !adding && <p style={{ color: "var(--muted)", margin: 0 }}><T>No courses yet.</T></p>}
        {own.map((course) => {
          const next = nextSessionOn(course);
          return (
            <div className="timeline-card" key={course.id}>
              <div className="timeline-card-head">
                <strong>{course.name} · {course.sessionsDone}/{course.totalSessions}</strong>
                <StatusPill tone={next ? "active" : "neutral"}>
                  {course.state === "ACTIVE" ? `${t("Next session")}: ${formatIstShortDate(next!)}` : course.state === "FINISHED" ? "Finished" : "Stopped"}
                </StatusPill>
              </div>
              {mayChange && course.state !== "STOPPED" && (
                <div className="day-actions">
                  {next && <button type="button" className="pill-button" disabled={busy} onClick={() => void change(course.id, "DONE", "Session saved.")}><T>Session done</T></button>}
                  {course.sessionsDone > 0 && <button type="button" className="pill-button" disabled={busy} onClick={() => void change(course.id, "UNDO", "Course saved.")}><T>Undo last session</T></button>}
                  {next && <button type="button" className="pill-button" disabled={busy} onClick={() => void change(course.id, "STOP", "Course saved.")}><T>Stop course</T></button>}
                </div>
              )}
            </div>
          );
        })}
        {mayChange && (adding ? (
          <form className="patient-form-grid" onSubmit={(event) => void add(event)}>
            <label><span><T>Treatment</T></span><input name="name" required minLength={2} maxLength={80} /></label>
            <label><span><T>Sessions</T></span><input name="total" type="number" required min={1} max={60} defaultValue={6} /></label>
            <label><span><T>Days between sessions</T></span><input name="gap" type="number" required min={1} max={365} defaultValue={28} /></label>
            <label><span><T>First session</T></span><input name="starts" type="date" required defaultValue={getIstDateKey()} /></label>
            <div className="day-actions">
              <button type="submit" className="primary-button" disabled={busy}><T>Start course</T></button>
              <button type="button" className="secondary-button" onClick={() => setAdding(false)}><T>Cancel</T></button>
            </div>
          </form>
        ) : (
          <div><button type="button" className="secondary-button" onClick={() => setAdding(true)}><T>+ Start a course</T></button></div>
        ))}
      </div>
    </section>
  );
}
