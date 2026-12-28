"use client";

import { useEffect, useMemo, useState } from "react";
import {
  formatIstShortDate,
  formatIstTime,
} from "@saarthi/core/domain/ist-time";
import { hasNoKnownAllergies } from "@saarthi/core/domain/allergies";
import { clearsAllergies, patientChanges, patientProblem } from "@saarthi/core/domain/patients";
import { T } from "@/src/lib/i18n";
import { useClinicStore } from "@/src/lib/store/ClinicStoreProvider";
import type { Patient, Specialty } from "@saarthi/core/types";
import { Modal, StatusPill, useToast } from "@/src/components/ui/Primitives";
import {
  NewBookingModal,
  type NewBookingPrefill,
} from "@/src/components/views/NewBookingModal";

export function PatientsView({
  onStartConsultationForPatient,
}: {
  onStartConsultationForPatient: (patientId: string) => void;
}) {
  const {
    patients,
    bookings,
    notes,
    followUps,
    registerPatient,
    updatePatient,
  } = useClinicStore();
  const { pushToast } = useToast();

  const [rawSearch, setRawSearch] = useState("");
  const [search, setSearch] = useState("");
  const [specialtyFilter, setSpecialtyFilter] = useState<"ALL" | Specialty>("ALL");
  const [showRegisterForm, setShowRegisterForm] = useState(patients.length === 0);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [bookingPrefill, setBookingPrefill] = useState<NewBookingPrefill | null>(null);
  /** The record as it looked when editing began, so only this person's changes are saved. */
  const [editing, setEditing] = useState<Patient | null>(null);

  // Debounce search (~250ms)
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(rawSearch.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [rawSearch]);

  const filtered = useMemo(() => {
    const query = search.toLowerCase();
    return patients.filter((patient) => {
      if (
        specialtyFilter !== "ALL" &&
        patient.primarySpecialty !== specialtyFilter
      ) {
        return false;
      }
      if (!query) return true;
      return `${patient.fullName} ${patient.phoneE164} ${patient.id} ${patient.allergies}`
        .toLowerCase()
        .includes(query);
    });
  }, [patients, search, specialtyFilter]);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === selectedPatientId) ?? null,
    [patients, selectedPatientId],
  );

  async function handleRegister(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const form = new FormData(event.currentTarget);
    const ageRaw = String(form.get("age") ?? "").trim();
    const age = ageRaw ? Number(ageRaw) : null;
    if (age !== null && (Number.isNaN(age) || age < 0 || age > 125)) {
      setFormError("Enter a valid age between 0 and 125.");
      return;
    }

    setSubmitting(true);
    const res = await registerPatient({
      fullName: String(form.get("name") ?? ""),
      phoneE164: String(form.get("phone") ?? ""),
      age,
      sex: String(form.get("sex") ?? "Female"),
      preferredLanguage: String(form.get("language") ?? "Hindi") as Patient["preferredLanguage"],
      primarySpecialty:
        String(form.get("specialty")) === "ORTHOPAEDICS"
          ? "ORTHOPAEDICS"
          : "DERMATOLOGY",
      allergies: String(form.get("allergies") ?? "None reported"),
      whatsappConsent: form.get("whatsappConsent") === "on",
    });
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error);
      return;
    }

    setShowRegisterForm(false);
    pushToast(`Registered ${res.data.fullName} (${res.data.phoneE164}).`, "success");
  }

  async function handleUpdateProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPatient || !editing) return;
    const form = new FormData(event.currentTarget);
    const edited: Patient = {
      ...editing,
      fullName: String(form.get("name") ?? ""),
      phoneE164: String(form.get("phone") ?? ""),
      allergies: String(form.get("allergies") ?? ""),
      preferredLanguage: String(form.get("language")) as Patient["preferredLanguage"],
      whatsappConsent: form.get("whatsappConsent") === "on",
    };
    const problem = patientProblem({ fullName: edited.fullName, phone: edited.phoneE164, age: "" });
    if (problem) {
      pushToast(problem, "error");
      return;
    }
    const changes = patientChanges(editing, edited);
    if (Object.keys(changes).length === 0) {
      setEditing(null);
      return;
    }
    if (
      changes.allergies !== undefined &&
      clearsAllergies(selectedPatient.allergies, changes.allergies) &&
      !window.confirm(`Remove the recorded allergy (${selectedPatient.allergies})? No allergy warning will be shown.`)
    ) {
      return;
    }
    setSubmitting(true);
    const res = await updatePatient(selectedPatient.id, changes);
    setSubmitting(false);
    if (!res.ok) {
      pushToast(res.error, "error");
      return;
    }
    setEditing(null);
    pushToast("Patient record updated.", "success");
  }

  return (
    <>
      <div className="patient-toolbar">
        <label className="patient-search">
          <span>⌕</span>
          <input
            value={rawSearch}
            onChange={(event) => setRawSearch(event.target.value)}
            placeholder="Search by patient name, phone, allergies or ID"
          />
        </label>
        <div className="calendar-filters">
          <select
            aria-label="Filter patients by specialty"
            value={specialtyFilter}
            onChange={(event) =>
              setSpecialtyFilter(event.target.value as "ALL" | Specialty)
            }
          >
            <option value="ALL">All specialties ({patients.length})</option>
            <option value="DERMATOLOGY"><T>Dermatology</T></option>
            <option value="ORTHOPAEDICS"><T>Orthopaedics</T></option>
          </select>
          <button
            type="button"
            className="primary-button"
            onClick={() => {
              setFormError("");
              setShowRegisterForm(true);
            }}
          >
            <T>+ Register patient</T>
          </button>
        </div>
      </div>

      {showRegisterForm && (
        <form className="panel patient-form" onSubmit={handleRegister}>
          <div className="panel-heading">
            <div>
              <p className="eyebrow"><T>NEW CLINICAL RECORD</T></p>
              <h2><T>Register patient</T></h2>
            </div>
            <button
              type="button"
              className="form-close"
              onClick={() => setShowRegisterForm(false)}
              aria-label="Close registration form"
            >
              ×
            </button>
          </div>
          <div className="patient-form-grid">
            <label>
              <span><T>Full name</T></span>
              <input name="name" required autoComplete="name" placeholder="Patient name" />
            </label>
            <label>
              <span><T>Mobile number</T></span>
              <input name="phone" required type="tel" placeholder="+91 98765 43210" />
            </label>
            <label>
              <span><T>Age</T></span>
              <input name="age" required inputMode="numeric" placeholder="34" />
            </label>
            <label>
              <span><T>Sex</T></span>
              <select name="sex">
                <option value="Female"><T>Female</T></option>
                <option value="Male"><T>Male</T></option>
                <option value="Other"><T>Other</T></option>
                <option value="Prefer not to say"><T>Prefer not to say</T></option>
              </select>
            </label>
            <label>
              <span><T>Preferred language</T></span>
              <select name="language">
                <option value="Hindi"><T>Hindi</T></option>
                <option value="English"><T>English</T></option>
                <option value="Hinglish">Hinglish</option>
              </select>
            </label>
            <label>
              <span><T>Primary specialty</T></span>
              <select name="specialty">
                <option value="DERMATOLOGY"><T>Dermatology</T></option>
                <option value="ORTHOPAEDICS"><T>Orthopaedics</T></option>
              </select>
            </label>
            <label className="wide">
              <span><T>Known allergies</T></span>
              <input name="allergies" placeholder="None reported" />
            </label>
            <label className="wide" style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <input type="checkbox" name="whatsappConsent" style={{ width: 18, height: 18 }} />
              <span><T>The patient agrees to get reminders on WhatsApp</T></span>
            </label>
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
              onClick={() => setShowRegisterForm(false)}
            >
              <T>Cancel</T>
            </button>
            <button type="submit" className="primary-button" disabled={submitting}>
              {submitting ? "Saving…" : "Save patient record"}
            </button>
          </div>
        </form>
      )}

      <section className="patient-grid">
        {filtered.map((patient) => {
          const visitCount = bookings.filter(
            (b) => b.patientId === patient.id && b.state !== "REJECTED" && b.state !== "CANCELLED",
          ).length;
          const noteCount = notes.filter((n) => n.patientId === patient.id).length;

          return (
            <article className="panel patient-card" key={patient.id}>
              <div className="patient-card-top">
                <span className="patient-avatar large">
                  {patient.fullName
                    .split(" ")
                    .map((part) => part[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
                <StatusPill
                  tone={patient.primarySpecialty === "DERMATOLOGY" ? "active" : "lavender"}
                >
                  {patient.primarySpecialty === "ORTHOPAEDICS"
                    ? "Orthopaedics"
                    : "Dermatology"}
                </StatusPill>
              </div>
              <h2>{patient.fullName}</h2>
              <p>
                {patient.phoneE164} · {visitCount} visit{visitCount === 1 ? "" : "s"} ·{" "}
                {noteCount} note{noteCount === 1 ? "" : "s"}
              </p>
              <dl>
                <div>
                  <dt><T>Age / sex</T></dt>
                  <dd>
                    {patient.age ?? "—"} · {patient.sex}
                  </dd>
                </div>
                <div>
                  <dt><T>Language</T></dt>
                  <dd>{patient.preferredLanguage}</dd>
                </div>
                <div>
                  <dt><T>Last visit</T></dt>
                  <dd>
                    {patient.lastVisitAt
                      ? formatIstShortDate(patient.lastVisitAt)
                      : "New patient"}
                  </dd>
                </div>
                <div>
                  <dt><T>Allergies</T></dt>
                  <dd>{patient.allergies}</dd>
                </div>
              </dl>
              <button
                type="button"
                className="patient-open"
                onClick={() => {
                  setEditing(null);
                  setSelectedPatientId(patient.id);
                }}
              >
                <T>Open longitudinal record</T> <span>→</span>
              </button>
            </article>
          );
        })}
      </section>

      {filtered.length === 0 && (
        <div className="panel empty-state tall">
          {patients.length === 0
            ? showRegisterForm
              ? "No patients yet. Fill in the form above to add the first one."
              : "No patients yet. Use + Register patient to add the first one."
            : "No matching patient records."}
        </div>
      )}

      <Modal
        open={Boolean(selectedPatient)}
        onClose={() => setSelectedPatientId(null)}
        eyebrow={selectedPatient ? `LONGITUDINAL RECORD · ${selectedPatient.id}` : undefined}
        title={selectedPatient?.fullName ?? "Patient record"}
        wide
      >
        {selectedPatient && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div
              className={`allergy-banner ${hasNoKnownAllergies(selectedPatient.allergies) ? "clear" : ""}`}
              style={{ marginBottom: 0 }}
            >
              {hasNoKnownAllergies(selectedPatient.allergies)
                ? "✓ No known drug/contact allergies reported"
                : `⚠ Allergies: ${selectedPatient.allergies}`}
            </div>

            {editing ? (
              <form className="booking-modal-form" onSubmit={handleUpdateProfile}>
                <div className="patient-form-grid">
                  <label>
                    <span><T>Full name</T></span>
                    <input name="name" required defaultValue={selectedPatient.fullName} />
                  </label>
                  <label>
                    <span><T>Mobile number</T></span>
                    <input name="phone" required defaultValue={selectedPatient.phoneE164} />
                  </label>
                  <label>
                    <span><T>Preferred language</T></span>
                    <select name="language" defaultValue={selectedPatient.preferredLanguage}>
                      <option value="Hindi"><T>Hindi</T></option>
                      <option value="English"><T>English</T></option>
                      <option value="Hinglish">Hinglish</option>
                    </select>
                  </label>
                  <label>
                    <span><T>Allergies</T></span>
                    <input name="allergies" defaultValue={selectedPatient.allergies} />
                  </label>
                  <label className="wide" style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <input
                      type="checkbox"
                      name="whatsappConsent"
                      defaultChecked={selectedPatient.whatsappConsent}
                      style={{ width: 18, height: 18 }}
                    />
                    <span>WhatsApp reminder consent active</span>
                  </label>
                </div>
                <div className="editor-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setEditing(null)}
                  >
                    <T>Cancel</T>
                  </button>
                  <button type="submit" className="primary-button" disabled={submitting}>
                    Save changes
                  </button>
                </div>
              </form>
            ) : (
              <>
                <dl className="detail-grid" style={{ marginBottom: 0 }}>
                  <div>
                    <dt>Mobile</dt>
                    <dd>{selectedPatient.phoneE164}</dd>
                  </div>
                  <div>
                    <dt>Demographics</dt>
                    <dd>
                      {selectedPatient.age ?? "—"} yrs · {selectedPatient.sex} ·{" "}
                      {selectedPatient.preferredLanguage}
                    </dd>
                  </div>
                  <div>
                    <dt><T>Primary specialty</T></dt>
                    <dd>
                      {selectedPatient.primarySpecialty === "ORTHOPAEDICS"
                        ? "Orthopaedics"
                        : "Dermatology"}
                    </dd>
                  </div>
                  <div>
                    <dt>Reminder consent</dt>
                    <dd>
                      {selectedPatient.whatsappConsent
                        ? "WhatsApp consented"
                        : "SMS / Staff call fallback only"}
                    </dd>
                  </div>
                </dl>

                <div className="detail-actions" style={{ marginTop: 0, justifyContent: "flex-start" }}>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() =>
                      setBookingPrefill({
                        patientId: selectedPatient.id,
                        patientName: selectedPatient.fullName,
                        patientPhone: selectedPatient.phoneE164,
                      })
                    }
                  >
                    + Book appointment
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      const id = selectedPatient.id;
                      setSelectedPatientId(null);
                      onStartConsultationForPatient(id);
                    }}
                  >
                    + Start consultation
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setEditing(selectedPatient)}
                  >
                    Edit demographics
                  </button>
                </div>
              </>
            )}

            <section>
              <p className="eyebrow">APPOINTMENTS</p>
              <div className="timeline-list">
                {bookings.filter((b) => b.patientId === selectedPatient.id).length === 0 ? (
                  <p style={{ color: "var(--muted)", margin: 0 }}>No appointments recorded yet.</p>
                ) : (
                  bookings
                    .filter((b) => b.patientId === selectedPatient.id)
                    .map((bk) => (
                      <div className="timeline-card" key={bk.id}>
                        <div className="timeline-card-head">
                          <strong>
                            {formatIstShortDate(bk.startsAt)} · {formatIstTime(bk.startsAt)} —{" "}
                            {bk.doctorName}
                          </strong>
                          <StatusPill
                            tone={
                              bk.state === "CONFIRMED" || bk.state === "COMPLETED"
                                ? "active"
                                : bk.state === "REVIEW_REQUESTED"
                                  ? "warning"
                                  : "danger"
                            }
                          >
                            {bk.state}
                          </StatusPill>
                        </div>
                        <p>{bk.intent || bk.visitType}</p>
                      </div>
                    ))
                )}
              </div>
            </section>

            <section>
              <p className="eyebrow">CLINICAL NOTES & PRESCRIPTIONS</p>
              <div className="timeline-list">
                {notes.filter((n) => n.patientId === selectedPatient.id).length === 0 ? (
                  <p style={{ color: "var(--muted)", margin: 0 }}>No consultation notes yet.</p>
                ) : (
                  notes
                    .filter((n) => n.patientId === selectedPatient.id)
                    .map((note) => (
                      <div className="timeline-card" key={note.id}>
                        <div className="timeline-card-head">
                          <strong>{note.workingDiagnosis || "Draft consultation"}</strong>
                          <StatusPill tone={note.noteState === "APPROVED_LOCKED" ? "active" : "warning"}>
                            {note.noteState === "APPROVED_LOCKED" ? "Signed & locked" : "Draft"}
                          </StatusPill>
                        </div>
                        <p>{note.chiefComplaint}</p>
                        {note.prescription.length > 0 && (
                          <p>
                            <strong>Rx:</strong>{" "}
                            {note.prescription
                              .map((rx) => `${rx.medicine} (${rx.instruction})`)
                              .join(" · ")}
                          </p>
                        )}
                      </div>
                    ))
                )}
              </div>
            </section>

            <section>
              <p className="eyebrow">FOLLOW-UP TASKS</p>
              <div className="timeline-list">
                {followUps.filter((f) => f.patientId === selectedPatient.id).length === 0 ? (
                  <p style={{ color: "var(--muted)", margin: 0 }}>No follow-up tasks scheduled.</p>
                ) : (
                  followUps
                    .filter((f) => f.patientId === selectedPatient.id)
                    .map((task) => (
                      <div className="timeline-card" key={task.id}>
                        <div className="timeline-card-head">
                          <strong>{task.reason}</strong>
                          <StatusPill tone={task.state === "COMPLETED" || task.state === "BOOKED" ? "active" : "warning"}>
                            {task.state} · Due {formatIstShortDate(task.dueAt)}
                          </StatusPill>
                        </div>
                        {task.outreachNote && <p>{task.outreachNote}</p>}
                      </div>
                    ))
                )}
              </div>
            </section>
          </div>
        )}
      </Modal>

      {bookingPrefill && (
        <NewBookingModal
          open
          prefill={bookingPrefill}
          onClose={() => setBookingPrefill(null)}
        />
      )}
    </>
  );
}
