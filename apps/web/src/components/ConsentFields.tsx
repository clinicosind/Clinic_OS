"use client";

import { useState } from "react";
import {
  CONSENT_STATUS_TEXT,
  consentProblem,
  consentStatus,
  NOTICE,
  NOTICE_VERSION,
  type ConsentChoice,
} from "@saarthi/core/domain/consent";
import { formatIstShortDate, formatIstTime } from "@saarthi/core/domain/ist-time";
import type { ActionResult, Patient } from "@saarthi/core/types";
import { T, useLanguage } from "@/src/lib/i18n";

const row = { flexDirection: "row", alignItems: "center", gap: 10 } as const;
const box = { flex: "none", width: 18, height: 18 } as const;

/** Reads the fields below out of the form they are in. */
export function readConsent(form: FormData): ConsentChoice {
  const guardian = form.get("givenBy") === "GUARDIAN";
  return {
    treatment: form.get("treatment") === "on",
    whatsapp: form.get("whatsapp") === "on",
    noticeVersion: NOTICE_VERSION,
    noticeLanguage: form.get("noticeLanguage") === "English" ? "English" : "Hindi",
    givenBy: guardian ? "GUARDIAN" : "PATIENT",
    guardianName: guardian ? String(form.get("guardianName") ?? "") : "",
    guardianRelation: guardian ? String(form.get("guardianRelation") ?? "") : "",
  };
}

/** The notice, and the patient's answers. Nothing is ticked for them. */
export function ConsentFields() {
  const { lang } = useLanguage();
  const [noticeLanguage, setNoticeLanguage] = useState<ConsentChoice["noticeLanguage"]>(lang === "hi" ? "Hindi" : "English");
  const [givenBy, setGivenBy] = useState<ConsentChoice["givenBy"]>("PATIENT");
  const code = noticeLanguage === "Hindi" ? "hi" : "en";
  return (
    <>
      <div className="wide consent-notice" lang={code}>
        <strong>{NOTICE[code].title}</strong>
        <ul>{NOTICE[code].points.map((point) => <li key={point}>{point}</li>)}</ul>
        <a href="/consent-poster" target="_blank" rel="noreferrer"><T>Print this as a poster</T></a>
      </div>
      <label>
        <span><T>Notice read in</T></span>
        <select name="noticeLanguage" value={noticeLanguage}
          onChange={(event) => setNoticeLanguage(event.target.value === "English" ? "English" : "Hindi")}>
          <option value="Hindi"><T>Hindi</T></option>
          <option value="English"><T>English</T></option>
        </select>
      </label>
      <label>
        <span><T>Who agreed</T></span>
        <select name="givenBy" value={givenBy}
          onChange={(event) => setGivenBy(event.target.value === "GUARDIAN" ? "GUARDIAN" : "PATIENT")}>
          <option value="PATIENT"><T>The patient</T></option>
          <option value="GUARDIAN"><T>Parent or guardian</T></option>
        </select>
      </label>
      {givenBy === "GUARDIAN" && (
        <>
          <label>
            <span><T>Parent or guardian’s name</T></span>
            <input name="guardianName" required maxLength={100} />
          </label>
          <label>
            <span><T>Relation to the patient</T></span>
            <input name="guardianRelation" required maxLength={50} />
          </label>
        </>
      )}
      <label className="wide" style={row}>
        <input type="checkbox" name="treatment" style={box} />
        <span><T>They heard the notice and agree to the clinic keeping this record</T></span>
      </label>
      <label className="wide" style={row}>
        <input type="checkbox" name="whatsapp" style={box} />
        <span><T>They also agree to get reminders on WhatsApp</T></span>
      </label>
    </>
  );
}

/** What the patient has agreed to, with a way to change it. Used on the patient's record. */
export function ConsentPanel({ patient, onSave }: {
  patient: Patient;
  onSave: (choice: ConsentChoice) => Promise<ActionResult<Patient>>;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const status = consentStatus(patient);
  const { consent } = patient;

  async function save(choice: ConsentChoice) {
    const problem = consentProblem(choice, patient.age);
    setError(problem?.error ?? "");
    if (problem) return;
    setBusy(true);
    const res = await onSave(choice);
    setBusy(false);
    if (res.ok) setOpen(false);
    else setError(res.error);
  }

  function withdraw() {
    if (!window.confirm("Record that the patient withdraws their agreement? WhatsApp reminders are turned off too.")) return;
    void save({
      treatment: false, whatsapp: false, noticeVersion: NOTICE_VERSION, noticeLanguage: "Hindi",
      givenBy: consent?.givenBy ?? "PATIENT", guardianName: consent?.guardianName ?? "", guardianRelation: consent?.guardianRelation ?? "",
    });
  }

  return (
    <section>
      <p className="eyebrow"><T>PATIENT’S AGREEMENT</T></p>
      <div className={`allergy-banner ${status === "GIVEN" ? "clear" : ""}`} style={{ marginBottom: 8 }}>
        <T>{CONSENT_STATUS_TEXT[status]}</T>
      </div>
      <p style={{ color: "var(--muted)", margin: "0 0 8px" }}>
        <T>{consent?.granted && patient.whatsappConsent ? "WhatsApp reminders: yes" : "WhatsApp reminders: no"}</T>
        {consent && (
          <>
            {" · "}{formatIstShortDate(consent.recordedAt)} {formatIstTime(consent.recordedAt)} · {consent.recordedByName}
            {consent.givenBy === "GUARDIAN" && ` · ${consent.guardianName} (${consent.guardianRelation})`}
          </>
        )}
      </p>
      {open ? (
        <form className="booking-modal-form" onSubmit={(event) => {
          event.preventDefault();
          const choice = readConsent(new FormData(event.currentTarget));
          if (!choice.treatment) return setError("Tick the agreement, or use “Patient withdraws”.");
          void save(choice);
        }}>
          <div className="patient-form-grid"><ConsentFields /></div>
          {error && <div className="auth-feedback error" role="alert">{error}</div>}
          <div className="editor-actions">
            <button type="button" className="secondary-button" onClick={() => { setOpen(false); setError(""); }}><T>Cancel</T></button>
            <button type="submit" className="primary-button" disabled={busy}><T>Save the answer</T></button>
          </div>
        </form>
      ) : (
        <>
          {error && <div className="auth-feedback error" role="alert">{error}</div>}
          <div className="detail-actions" style={{ marginTop: 0, justifyContent: "flex-start" }}>
            <button type="button" className="secondary-button" onClick={() => setOpen(true)}><T>Record a new answer</T></button>
            {consent?.granted && (
              <button type="button" className="secondary-button" disabled={busy} onClick={withdraw}><T>Patient withdraws</T></button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
