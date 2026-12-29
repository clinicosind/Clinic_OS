"use client";

import { useMemo, useState } from "react";
import { formatRupees } from "@saarthi/core/domain/billing";
import { buildDay, type DayItem, type DayKind } from "@saarthi/core/domain/day";
import { addDaysToIstDate, formatIst24Hour, formatIstWeekdayShort, getIstDateKey } from "@saarthi/core/domain/ist-time";
import { contactPhone } from "@saarthi/core/domain/patients";
import { canBill } from "@saarthi/core/domain/permissions";
import { whatsappLink } from "@saarthi/core/domain/whatsapp";
import type { AppView } from "@saarthi/core/types";
import { BillModal, NewBillModal } from "@/src/components/BillModals";
import { StatusPill, useToast } from "@/src/components/ui/Primitives";
import { NewBookingModal, type NewBookingPrefill } from "@/src/components/views/NewBookingModal";
import { T, useLanguage } from "@/src/lib/i18n";
import { useClinicStore } from "@/src/lib/store/ClinicStoreProvider";

const GROUPS: Record<DayKind, string> = {
  WAITING: "Waiting for the doctor",
  APPROVE: "Bookings to approve",
  UNBILLED: "Seen but not billed",
  UNPAID: "Bills not paid",
  SESSION: "Treatment sessions due",
  FOLLOW_UP: "Patients to call",
  DRAFT: "Notes not signed",
};

const DOCTOR_KEY = "saarthi.my-day-doctor";
const savedDoctor = () => { try { return window.localStorage.getItem(DOCTOR_KEY) ?? ""; } catch { return ""; } };

/** One list of everything still open on a clinic day. An empty list means the day is finished. */
export function MyDayView({ onNavigate, onStartConsultation }: {
  onNavigate: (view: AppView) => void;
  onStartConsultation: (patientId: string | null, bookingId: string | null) => void;
}) {
  const clinic = useClinicStore();
  const { actor, workspace, bookings, bills, courses, followUps, notes, patients, doctors, changeCourse, updateFollowUpStatus } = clinic;
  const { pushToast } = useToast();
  const { t } = useLanguage();
  const [date, setDate] = useState(getIstDateKey());
  const [chosen, setChosen] = useState(savedDoctor);
  const [busy, setBusy] = useState("");
  const [billing, setBilling] = useState<DayItem | null>(null);
  const [openBill, setOpenBill] = useState("");
  const [booking, setBooking] = useState<NewBookingPrefill | null>(null);

  const today = getIstDateKey();
  const doctorId = doctors.some((d) => d.id === chosen) ? chosen : null;
  const seesBills = canBill(actor.role, actor.isOwner);
  // An owner who is a doctor needs the waiting patient first, like any doctor.
  const role = actor.isDoctor ? "DOCTOR" : actor.role;
  const day = useMemo(
    () => buildDay({ bookings, bills, courses, followUps, notes, patients }, { role, seesBills }, { date, doctorId }),
    [role, bills, bookings, courses, date, doctorId, followUps, notes, patients, seesBills],
  );
  const groups = [...new Set(day.todo.map((i) => i.kind))].map((kind) => ({ kind, items: day.todo.filter((i) => i.kind === kind) }));

  async function run(id: string, action: () => Promise<{ ok: true } | { ok: false; error: string }>, done: string) {
    setBusy(id);
    const res = await action();
    setBusy("");
    pushToast(res.ok ? t(done) : res.error, res.ok ? "success" : "error");
  }

  function actions(item: DayItem) {
    const patient = patients.find((p) => p.id === item.patientId);
    const button = (label: string, onClick: () => void, main = false) => (
      <button type="button" className={main ? "primary-button" : "pill-button"} disabled={busy === item.id} onClick={onClick}>{t(label)}</button>
    );
    const book = (extra: Partial<NewBookingPrefill>) => setBooking({
      patientId: item.patientId ?? undefined, patientName: item.patientName,
      patientPhone: patient?.phoneE164 ?? "", visitType: "Follow-up", intent: item.detail, ...extra,
    });
    const chat = patient && whatsappLink(patient, workspace.clinicName);
    const message = chat && <a className="pill-button" href={chat} target="_blank" rel="noopener noreferrer">{t("WhatsApp")}</a>;
    switch (item.kind) {
      case "WAITING": return button("Start visit", () => onStartConsultation(item.patientId, item.id), true);
      case "APPROVE": return button("Review", () => onNavigate("Approvals"), true);
      case "UNBILLED": return button("Make bill", () => setBilling(item), true);
      case "UNPAID": return button("Take payment", () => setOpenBill(item.id), true);
      case "DRAFT": return button("Open note", () => onStartConsultation(item.patientId, null), true);
      case "SESSION": return <>
        {button("Book", () => book({}), true)}{message}
        {seesBills && date === today && button("Session done", () => void run(item.id, () => changeCourse(item.id, "DONE"), "Session saved."))}
      </>;
      case "FOLLOW_UP": {
        const task = followUps.find((f) => f.id === item.id)!;
        return <>
          {button("Book", () => book({ patientPhone: contactPhone(task, patients), doctorId: task.doctorId ?? undefined, followUpTaskId: task.id }), true)}{message}
          {button("Called", () => void run(item.id, () => updateFollowUpStatus(item.id, "CONTACTED", `Contacted by ${actor.name}.`), "Call saved."))}
        </>;
      }
    }
  }

  return (
    <>
      <div className="day-bar">
        <div className="day-actions">
          <button type="button" className="secondary-button" aria-label={t("Previous day")} onClick={() => setDate(addDaysToIstDate(date, -1))}>←</button>
          <strong>{formatIstWeekdayShort(date)}</strong>
          <button type="button" className="secondary-button" aria-label={t("Next day")} onClick={() => setDate(addDaysToIstDate(date, 1))}>→</button>
          {date !== today && <button type="button" className="text-button" onClick={() => setDate(today)}><T>Today</T></button>}
        </div>
        {doctors.length > 1 && (
          <label>
            <span><T>Whose day</T></span>
            <select value={doctorId ?? ""} onChange={(event) => {
              setChosen(event.target.value);
              try { window.localStorage.setItem(DOCTOR_KEY, event.target.value); } catch { /* the choice lasts until the page closes */ }
            }}>
              <option value="">{t("Whole clinic")}</option>
              {doctors.map((d) => <option key={d.id} value={d.id}>{d.displayName}</option>)}
            </select>
          </label>
        )}
      </div>

      <section className="day-numbers">
        <div><strong>{day.seen}/{day.visits.length}</strong><span><T>Patients seen</T></span></div>
        {seesBills && <div><strong>{formatRupees(day.billed)}</strong><span><T>Billed</T></span></div>}
        {seesBills && <div><strong>{formatRupees(day.collected)}</strong><span><T>Collected</T></span></div>}
        <div data-open={day.todo.length > 0 || undefined}><strong>{day.todo.length}</strong><span><T>Still to do</T></span></div>
      </section>

      {groups.length === 0 && (
        <article className="panel day-done">
          <h2><T>Nothing left for this day.</T></h2>
          <p><T>No open tasks are listed for this day.</T></p>
        </article>
      )}
      {groups.map(({ kind, items }) => (
        <article className="panel day-group" key={kind}>
          <h2>{t(GROUPS[kind])} <span className="count-badge">{items.length}</span></h2>
          <ul className="day-list">
            {items.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.patientName}</strong>
                  <small>{item.at ? `${formatIst24Hour(item.at)} · ` : ""}{item.detail}</small>
                </div>
                {item.amount !== null && <b>{formatRupees(item.amount)}</b>}
                {item.daysLate > 0 && <StatusPill tone="danger">{`${item.daysLate} ${t(item.daysLate === 1 ? "day late" : "days late")}`}</StatusPill>}
                <div className="day-actions">{actions(item)}</div>
              </li>
            ))}
          </ul>
        </article>
      ))}

      <article className="panel day-group">
        <div className="panel-heading">
          <h2>{t("The day's visits")}</h2>
          <button type="button" className="text-button" onClick={() => onNavigate("Clinic calendar")}><T>Open calendar</T></button>
        </div>
        {day.visits.length === 0 ? <div className="empty-state"><T>No visits on this day.</T></div> : (
          <ul className="day-list">
            {day.visits.map((visit) => (
              <li key={visit.id}>
                <div><strong>{visit.patientName}</strong><small>{formatIst24Hour(visit.startsAt)} · {visit.doctorName}</small></div>
                <StatusPill tone={visit.state === "REVIEW_REQUESTED" ? "warning" : visit.checkedIn || visit.state === "COMPLETED" ? "active" : "neutral"}>
                  {visit.state === "REVIEW_REQUESTED" ? "Needs approval" : visit.state === "COMPLETED" ? "Completed" : visit.checkedIn ? "Checked in" : "Confirmed"}
                </StatusPill>
              </li>
            ))}
          </ul>
        )}
      </article>

      {billing?.patientId && (
        <NewBillModal patientId={billing.patientId} bookingId={billing.id} onClose={() => setBilling(null)}
          onSaved={(id) => { setBilling(null); setOpenBill(id); }} />
      )}
      {openBill && <BillModal billId={openBill} onClose={() => setOpenBill("")} />}
      {booking && <NewBookingModal open prefill={booking} onClose={() => setBooking(null)} />}
    </>
  );
}
