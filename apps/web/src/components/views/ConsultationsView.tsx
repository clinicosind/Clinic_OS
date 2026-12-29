"use client";

import { useMemo, useState } from "react";
import {
  addDaysToIstDate,
  formatIstShortDate,
  formatIstTime,
  getIstDateKey,
} from "@saarthi/core/domain/ist-time";
import { canSignClinicalNote, formatRoleLabel } from "@saarthi/core/domain/permissions";
import { hasNoKnownAllergies } from "@saarthi/core/domain/allergies";
import { T, useLanguage } from "@/src/lib/i18n";
import { useClinicStore } from "@/src/lib/store/ClinicStoreProvider";
import type {
  ConsultationNote,
  FollowUpPriority,
  PrescriptionItem,
  Specialty,
} from "@saarthi/core/types";
import { PrescriptionSheet } from "@/src/components/PrintSheets";
import { StatusPill, useToast } from "@/src/components/ui/Primitives";

function makeRxItem(): PrescriptionItem {
  return {
    id: `rx-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    medicine: "",
    instruction: "",
    duration: "",
  };
}

export function ConsultationsView({
  initialPatientId,
  initialBookingId,
}: {
  initialPatientId?: string | null;
  initialBookingId?: string | null;
}) {
  const { t } = useLanguage();
  const {
    actor,
    patients,
    bookings,
    notes,
    saveNoteDraft,
    approveAndLockNote,
  } = useClinicStore();
  const { pushToast } = useToast();

  const initialBooking = bookings.find((b) => b.id === initialBookingId) ?? null;
  const defaultPatientId =
    initialPatientId ??
    initialBooking?.patientId ??
    patients[0]?.id ??
    "";

  const [selectedPatientId, setSelectedPatientId] = useState(defaultPatientId);
  const [selectedBookingId, setSelectedBookingId] = useState(
    initialBookingId ?? "",
  );
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [specialty, setSpecialty] = useState<Specialty>(
    initialBooking?.specialty ??
      patients.find((p) => p.id === defaultPatientId)?.primarySpecialty ??
      "DERMATOLOGY",
  );
  const [chiefComplaint, setChiefComplaint] = useState(
    initialBooking?.intent ?? "",
  );
  const [workingDiagnosis, setWorkingDiagnosis] = useState("");
  const [prescription, setPrescription] = useState<PrescriptionItem[]>([
    makeRxItem(),
  ]);
  const [followUpDate, setFollowUpDate] = useState(
    addDaysToIstDate(getIstDateKey(), 14),
  );
  const [followUpReason, setFollowUpReason] = useState("");
  const [followUpPriority, setFollowUpPriority] =
    useState<FollowUpPriority>("ROUTINE");
  const [busyMode, setBusyMode] = useState<"idle" | "draft" | "sign">("idle");
  const [formError, setFormError] = useState("");
  const [printing, setPrinting] = useState<ConsultationNote | null>(null);

  const canSign = canSignClinicalNote(actor);
  const selectedPatient =
    patients.find((p) => p.id === selectedPatientId) ?? null;

  const patientBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.patientId === selectedPatientId &&
          b.state !== "REJECTED" &&
          b.state !== "CANCELLED",
      ),
    [bookings, selectedPatientId],
  );

  const patientNotes = useMemo(
    () =>
      notes.filter(
        (n) =>
          (selectedPatientId && n.patientId === selectedPatientId) ||
          (selectedPatient && n.patientName === selectedPatient.fullName),
      ),
    [notes, selectedPatient, selectedPatientId],
  );

  const draftNotes = patientNotes.filter((n) => n.noteState === "DRAFT");
  const lockedNotes = patientNotes.filter((n) => n.noteState === "APPROVED_LOCKED");

  function resetComposer(nextPatientId: string) {
    const nextPatient = patients.find((p) => p.id === nextPatientId);
    setSelectedPatientId(nextPatientId);
    setSelectedBookingId("");
    setActiveDraftId(null);
    setSpecialty(nextPatient?.primarySpecialty ?? "DERMATOLOGY");
    setChiefComplaint("");
    setWorkingDiagnosis("");
    setPrescription([makeRxItem()]);
    setFollowUpDate(addDaysToIstDate(getIstDateKey(), 14));
    setFollowUpReason("");
    setFollowUpPriority("ROUTINE");
    setFormError("");
  }

  function loadDraftIntoEditor(noteId: string) {
    const draft = notes.find((n) => n.id === noteId);
    if (!draft) return;
    setActiveDraftId(draft.id);
    setSpecialty(draft.specialty);
    setSelectedBookingId(draft.bookingId ?? "");
    setChiefComplaint(draft.chiefComplaint);
    setWorkingDiagnosis(draft.workingDiagnosis);
    setPrescription(
      draft.prescription.length > 0 ? draft.prescription : [makeRxItem()],
    );
    setFollowUpDate(draft.followUpDate ?? "");
    setFollowUpReason(draft.followUpReason);
    setFollowUpPriority(draft.followUpPriority);
    setFormError("");
    pushToast("Loaded saved draft into editor.", "info");
  }

  function cleanedPrescription(): PrescriptionItem[] {
    return prescription
      .map((item) => ({
        ...item,
        medicine: item.medicine.trim(),
        instruction: item.instruction.trim(),
        duration: item.duration.trim(),
      }))
      .filter((item) => item.medicine.length > 0);
  }

  async function handleSaveDraft() {
    setFormError("");
    if (!selectedPatient) {
      setFormError("Register and select a patient before saving a draft.");
      return;
    }
    if (!chiefComplaint.trim()) {
      setFormError("Enter the chief complaint / clinical history first.");
      return;
    }
    setBusyMode("draft");
    const res = await saveNoteDraft({
      noteId: activeDraftId ?? undefined,
      patientId: selectedPatient.id,
      bookingId: selectedBookingId || null,
      patientName: selectedPatient.fullName,
      specialty,
      chiefComplaint,
      workingDiagnosis,
      prescription: cleanedPrescription(),
      followUpDate: followUpDate || null,
      followUpReason,
      followUpPriority,
    });
    setBusyMode("idle");
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    setActiveDraftId(res.data.id);
    pushToast(
      `Draft saved for ${selectedPatient.fullName}. You can resume editing or sign when ready.`,
      "success",
    );
  }

  async function handleSignAndLock() {
    setFormError("");
    if (!selectedPatient) {
      setFormError("Select a patient before signing the clinical note.");
      return;
    }
    setBusyMode("sign");
    const res = await approveAndLockNote({
      noteId: activeDraftId ?? undefined,
      patientId: selectedPatient.id,
      bookingId: selectedBookingId || null,
      patientName: selectedPatient.fullName,
      specialty,
      chiefComplaint,
      workingDiagnosis,
      prescription: cleanedPrescription(),
      followUpDate: followUpDate || null,
      followUpReason,
      followUpPriority,
    });
    setBusyMode("idle");
    if (!res.ok) {
      setFormError(res.error);
      pushToast(res.error, "error");
      return;
    }

    if (res.data.followUpError) {
      pushToast(
        `Note signed & locked for ${selectedPatient.fullName}, but the follow-up was not saved (${res.data.followUpError}). Add it in Follow-ups.`,
        "error",
      );
      resetComposer(selectedPatient.id);
      return;
    }
    pushToast(
      res.data.createdFollowUp
        ? `Clinical note signed & locked for ${selectedPatient.fullName}. Follow-up scheduled for ${formatIstShortDate(res.data.createdFollowUp.dueAt)}.`
        : `Clinical note signed & locked for ${selectedPatient.fullName}.`,
      "success",
    );
    resetComposer(selectedPatient.id);
  }

  return (
    <section className="consult-layout">
      {printing && <PrescriptionSheet note={printing} onClose={() => setPrinting(null)} />}
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <article className="panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow"><T>CURRENT PATIENT</T></p>
              <h2><T>Select patient</T></h2>
            </div>
            {selectedPatient && (
              <StatusPill tone={specialty === "DERMATOLOGY" ? "active" : "lavender"}>
                {specialty === "ORTHOPAEDICS" ? "Orthopaedics" : "Dermatology"}
              </StatusPill>
            )}
          </div>

          {patients.length === 0 ? (
            <div className="empty-state">
              No patients registered yet. Register a patient in the{" "}
              <strong><T>Patients</T></strong> screen first.
            </div>
          ) : (
            <div className="patient-form-grid">
              <label className="wide">
                <span><T>Patient</T></span>
                <select
                  aria-label="Select patient for consultation"
                  value={selectedPatientId}
                  onChange={(event) => resetComposer(event.target.value)}
                >
                  {patients.map((patient) => (
                    <option key={patient.id} value={patient.id}>
                      {patient.fullName} · {patient.phoneE164} ({patient.age ?? "—"}y,{" "}
                      {patient.sex})
                    </option>
                  ))}
                </select>
              </label>

              <label className="wide">
                <span><T>Linked appointment (optional)</T></span>
                <select
                  aria-label="Linked appointment"
                  value={selectedBookingId}
                  onChange={(event) => {
                    const id = event.target.value;
                    setSelectedBookingId(id);
                    const bk = bookings.find((b) => b.id === id);
                    if (bk && !chiefComplaint.trim()) {
                      setChiefComplaint(bk.intent);
                      setSpecialty(bk.specialty);
                    }
                  }}
                >
                  <option value="">Standalone consultation (no linked booking)</option>
                  {patientBookings.map((bk) => (
                    <option key={bk.id} value={bk.id}>
                      {formatIstShortDate(bk.startsAt)} {formatIstTime(bk.startsAt)} ·{" "}
                      {bk.doctorName} ({bk.state})
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {selectedPatient && (
            <div
              className={`allergy-banner ${hasNoKnownAllergies(selectedPatient.allergies) ? "clear" : ""}`}
              style={{ marginTop: 14, marginBottom: 0 }}
            >
              {hasNoKnownAllergies(selectedPatient.allergies)
                ? `✓ No known allergies on file · Language: ${selectedPatient.preferredLanguage}`
                : `⚠ ALLERGY ALERT: ${selectedPatient.allergies} · Verify before prescribing`}
            </div>
          )}
        </article>

        <article className="panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow"><T>SAVED DRAFTS & SIGNED NOTES</T></p>
              <h2>{selectedPatient ? `${selectedPatient.fullName}'s notes` : "Patient history"}</h2>
            </div>
            <span className="count-badge">{patientNotes.length}</span>
          </div>

          {draftNotes.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <p className="eyebrow">UNFINISHED DRAFTS (CLICK TO RESUME)</p>
              <div className="timeline-list">
                {draftNotes.map((draft) => (
                  <button
                    type="button"
                    key={draft.id}
                    className="popover-item"
                    onClick={() => loadDraftIntoEditor(draft.id)}
                  >
                    <div className="timeline-card-head">
                      <strong>{draft.workingDiagnosis || "Untitled draft"}</strong>
                      <StatusPill tone="warning">
                        {activeDraftId === draft.id ? "Editing now" : "Draft"}
                      </StatusPill>
                    </div>
                    <small>{draft.chiefComplaint.slice(0, 95)}</small>
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="eyebrow">SIGNED & LOCKED NOTES ({lockedNotes.length})</p>
          {lockedNotes.length === 0 ? (
            <div className="empty-state">
              <T>No signed consultation notes for this patient yet.</T>
            </div>
          ) : (
            <div className="timeline-list">
              {lockedNotes.map((item) => (
                <div className="timeline-card" key={item.id}>
                  <div className="timeline-card-head">
                    <strong>{item.workingDiagnosis}</strong>
                    <StatusPill tone="active"><T>Signed</T></StatusPill>
                  </div>
                  <p>{item.chiefComplaint}</p>
                  {item.prescription.length > 0 && (
                    <p>
                      <strong>Rx:</strong>{" "}
                      {item.prescription
                        .map((rx) =>
                          [rx.medicine, rx.instruction, rx.duration]
                            .filter(Boolean)
                            .join(" — "),
                        )
                        .join("; ")}
                    </p>
                  )}
                  <small style={{ color: "var(--muted)" }}>
                    Signed by {item.authorName}
                    {item.approvedAt ? ` · ${formatIstShortDate(item.approvedAt)}, ${formatIstTime(item.approvedAt)}` : ""}
                    {item.followUpDate
                      ? ` · Follow-up ${formatIstShortDate(item.followUpDate)}`
                      : ""}
                    {item.contentHash ? ` · Record code ${item.contentHash.slice(0, 10)}` : ""}
                  </small>
                  {item.prescription.length > 0 && (
                    <button type="button" className="pill-button" onClick={() => setPrinting(item)}><T>Print prescription</T></button>
                  )}
                </div>
              ))}
            </div>
          )}
        </article>
      </div>

      <article className="panel note-editor">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">
              {activeDraftId ? t("EDITING A SAVED DRAFT") : t("NEW CLINICAL NOTE")}
            </p>
            <h2><T>Visit summary</T></h2>
          </div>
          <StatusPill tone={canSign ? "warning" : "neutral"}>
            {canSign ? "You can sign notes" : `Draft only (${formatRoleLabel(actor.role)})`}
          </StatusPill>
        </div>

        <label>
          <span><T>Specialty</T></span>
          <select
            value={specialty}
            onChange={(event) => setSpecialty(event.target.value as Specialty)}
          >
            <option value="DERMATOLOGY"><T>Dermatology</T></option>
            <option value="ORTHOPAEDICS"><T>Orthopaedics</T></option>
          </select>
        </label>

        <label>
          <span><T>Chief complaint & history</T></span>
          <textarea
            rows={4}
            value={chiefComplaint}
            onChange={(event) => setChiefComplaint(event.target.value)}
            placeholder="Document symptoms, onset, examination findings, and relevant negatives…"
          />
        </label>

        <label>
          <span><T>Working diagnosis</T></span>
          <input
            value={workingDiagnosis}
            onChange={(event) => setWorkingDiagnosis(event.target.value)}
            placeholder="e.g. Allergic contact dermatitis / Grade 1 ankle sprain"
          />
        </label>

        <div>
          <div className="panel-heading" style={{ marginBottom: 8 }}>
            <span style={{ fontWeight: 700, fontSize: 13 }}><T>Prescription</T></span>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setPrescription((cur) => [...cur, makeRxItem()])}
            >
              <T>+ Add medicine</T>
            </button>
          </div>
          <div className="rx-editor">
            {prescription.map((item, idx) => (
              <div className="rx-row" key={item.id}>
                <input
                  aria-label={`Medicine ${idx + 1}`}
                  placeholder="Medicine & strength"
                  value={item.medicine}
                  onChange={(event) =>
                    setPrescription((cur) =>
                      cur.map((row) =>
                        row.id === item.id
                          ? { ...row, medicine: event.target.value }
                          : row,
                      ),
                    )
                  }
                />
                <input
                  aria-label={`Dosage ${idx + 1}`}
                  placeholder="Dosage / frequency"
                  value={item.instruction}
                  onChange={(event) =>
                    setPrescription((cur) =>
                      cur.map((row) =>
                        row.id === item.id
                          ? { ...row, instruction: event.target.value }
                          : row,
                      ),
                    )
                  }
                />
                <input
                  aria-label={`Duration ${idx + 1}`}
                  placeholder="Duration (e.g. 5 days)"
                  value={item.duration}
                  onChange={(event) =>
                    setPrescription((cur) =>
                      cur.map((row) =>
                        row.id === item.id
                          ? { ...row, duration: event.target.value }
                          : row,
                      ),
                    )
                  }
                />
                <button
                  type="button"
                  className="remove-button"
                  aria-label={`Remove prescription row ${idx + 1}`}
                  onClick={() =>
                    setPrescription((cur) =>
                      cur.length > 1
                        ? cur.filter((row) => row.id !== item.id)
                        : [makeRxItem()],
                    )
                  }
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="note-fields">
          <label>
            <span><T>Follow-up date</T></span>
            <input
              type="date"
              value={followUpDate}
              onChange={(event) => setFollowUpDate(event.target.value)}
            />
          </label>
          <label>
            <span><T>Follow-up priority</T></span>
            <select
              value={followUpPriority}
              onChange={(event) =>
                setFollowUpPriority(event.target.value as FollowUpPriority)
              }
            >
              <option value="ROUTINE"><T>Routine</T></option>
              <option value="PRIORITY"><T>Priority</T></option>
            </select>
          </label>
        </div>

        <div className="slot-suggestions" style={{ marginTop: -4 }}>
          <span><T>Quick follow-up:</T></span>
          {[7, 14, 30].map((days) => (
            <button
              key={days}
              type="button"
              className="slot-chip"
              onClick={() =>
                setFollowUpDate(addDaysToIstDate(getIstDateKey(), days))
              }
            >
              +{days} days
            </button>
          ))}
          <button
            type="button"
            className="slot-chip"
            onClick={() => setFollowUpDate("")}
          >
            <T>None</T>
          </button>
        </div>

        <label>
          <span><T>Follow-up care reason</T></span>
          <input
            value={followUpReason}
            onChange={(event) => setFollowUpReason(event.target.value)}
            placeholder="e.g. Reassess rash clearance and adjust antihistamine"
          />
        </label>

        <div className="safety-banner">
          <span>!</span>
          <p>
            <strong><T>Clinical safety checkpoint</T></strong>
            <br />
            {canSign
              ? t("Signing locks this note for good. If a follow-up date is set, it also creates the follow-up.")
              : `Only doctors can sign notes. You are signed in as ${formatRoleLabel(actor.role)}, so you can save a draft of your own.${actor.isOwner ? " If you are a doctor, say so in Doctors, under Your clinic." : ""}`}
          </p>
        </div>

        {formError && (
          <div className="auth-feedback error" role="alert">
            {formError}
          </div>
        )}

        <div className="editor-actions">
          <button
            type="button"
            className="secondary-button"
            disabled={busyMode !== "idle" || !selectedPatient}
            onClick={handleSaveDraft}
          >
            {busyMode === "draft" ? t("Saving draft…") : t("Save draft")}
          </button>
          <button
            type="button"
            className="primary-button"
            disabled={busyMode !== "idle" || !selectedPatient || !canSign}
            onClick={handleSignAndLock}
          >
            {busyMode === "sign"
              ? t("Signing & locking…")
              : t("Approve, sign & schedule follow-up")}
          </button>
        </div>
      </article>
    </section>
  );
}
