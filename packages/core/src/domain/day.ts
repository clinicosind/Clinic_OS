import type { Bill, Booking, ConsultationNote, FollowUpTask, Patient, StaffRole, TreatmentCourse } from "../types.ts";
import { nextSessionOn } from "./courses.ts";
import { addDaysToIstDate, getIstDateKey } from "./ist-time.ts";

export type DayKind = "WAITING" | "APPROVE" | "UNBILLED" | "UNPAID" | "SESSION" | "FOLLOW_UP" | "DRAFT";

/** One thing somebody must still do. `id` is the booking, bill, course, follow-up or note. */
export type DayItem = {
  kind: DayKind;
  id: string;
  patientId: string | null;
  patientName: string;
  detail: string;
  at: string | null;
  daysLate: number;
  amount: number | null;
};

export type ClinicDay = {
  date: string;
  visits: Booking[];
  seen: number;
  billed: number;
  collected: number;
  todo: DayItem[];
};

/** Unbilled visits stay on the list this long, so one missed evening isn't lost. */
export const UNBILLED_DAYS = 7;

const FIRST: Record<StaffRole, DayKind[]> = {
  DOCTOR: ["WAITING", "DRAFT", "APPROVE", "SESSION", "FOLLOW_UP", "UNBILLED", "UNPAID"],
  RECEPTIONIST: ["APPROVE", "WAITING", "UNBILLED", "UNPAID", "SESSION", "FOLLOW_UP", "DRAFT"],
  ADMINISTRATOR: ["UNBILLED", "UNPAID", "APPROVE", "SESSION", "FOLLOW_UP", "WAITING", "DRAFT"],
  FOLLOWUP_STAFF: ["FOLLOW_UP", "SESSION", "APPROVE", "WAITING", "DRAFT", "UNBILLED", "UNPAID"],
};

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** One clinic day: the visits, the money, and everything still open, most useful first for this person's role. */
export function buildDay(
  clinic: {
    bookings: readonly Booking[]; bills: readonly Bill[]; courses: readonly TreatmentCourse[];
    followUps: readonly FollowUpTask[]; notes: readonly ConsultationNote[]; patients: readonly Pick<Patient, "id" | "fullName">[];
  },
  who: { role: StaffRole; seesBills: boolean },
  options: { date?: string; doctorId?: string | null } = {},
): ClinicDay {
  const date = options.date ?? getIstDateKey();
  const dayOf = (iso: string) => getIstDateKey(new Date(iso));
  const ofDoctor = (x: { doctorId: string | null }) => !options.doctorId || x.doctorId === options.doctorId;
  const live = clinic.bookings.filter((b) => b.state !== "REJECTED" && b.state !== "CANCELLED");
  const visits = live.filter((b) => ofDoctor(b) && dayOf(b.startsAt) === date).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const nameOf = new Map(clinic.patients.map((p) => [p.id, p.fullName]));
  const bills = clinic.bills.filter((b) => b.state !== "CANCELLED");
  const billedVisits = new Set(bills.map((b) => b.bookingId));
  const visitById = new Map(clinic.bookings.map((b) => [b.id, b]));
  const billOfDoctor = (b: Bill) => !options.doctorId || (b.bookingId !== null && visitById.get(b.bookingId)?.doctorId === options.doctorId);
  const booked = new Set(live.filter((b) => b.state !== "COMPLETED" && dayOf(b.startsAt) >= date).map((b) => b.patientId));

  const todo: DayItem[] = [];
  const add = (item: Omit<DayItem, "daysLate" | "amount"> & { due: string; amount?: number }) => {
    const { due, amount = null, ...rest } = item;
    todo.push({ ...rest, amount, daysLate: Math.max(0, daysBetween(due, date)) });
  };

  for (const b of live) {
    if (!ofDoctor(b)) continue;
    const day = dayOf(b.startsAt);
    const base = { id: b.id, patientId: b.patientId, patientName: b.patientName, at: b.startsAt, due: day };
    if (b.state === "REVIEW_REQUESTED" && day === date) add({ ...base, kind: "APPROVE", detail: b.doctorName });
    if (b.checkedIn && b.state === "CONFIRMED" && day === date) add({ ...base, kind: "WAITING", detail: b.doctorName });
    if (who.seesBills && b.state === "COMPLETED" && b.patientId && !billedVisits.has(b.id)
      && day <= date && day >= addDaysToIstDate(date, -UNBILLED_DAYS)) add({ ...base, kind: "UNBILLED", detail: b.doctorName });
  }
  if (who.seesBills) for (const b of bills) {
    if (b.state === "UNPAID" && dayOf(b.createdAt) <= date && billOfDoctor(b))
      add({ kind: "UNPAID", id: b.id, patientId: b.patientId, patientName: b.patientName, detail: `Bill ${b.billNo}`, at: null, due: dayOf(b.createdAt), amount: b.total });
  }
  // Courses belong to the clinic, not to one doctor, so they show whichever doctor is chosen.
  for (const c of clinic.courses) {
    const due = nextSessionOn(c);
    if (due && due <= date && !booked.has(c.patientId))
      add({ kind: "SESSION", id: c.id, patientId: c.patientId, patientName: nameOf.get(c.patientId) ?? "", at: null, due, detail: `${c.name} ${c.sessionsDone + 1}/${c.totalSessions}` });
  }
  for (const f of clinic.followUps) {
    const due = dayOf(f.dueAt);
    if (ofDoctor(f) && due <= date && ["SCHEDULED", "DUE", "SNOOZED", "UNREACHABLE"].includes(f.state))
      add({ kind: "FOLLOW_UP", id: f.id, patientId: f.patientId, patientName: f.patientName, detail: f.reason, at: null, due });
  }
  for (const n of clinic.notes) {
    const visit = n.bookingId ? visitById.get(n.bookingId) : null;
    if (n.noteState === "DRAFT" && dayOf(n.createdAt) <= date && (!options.doctorId || visit?.doctorId === options.doctorId))
      add({ kind: "DRAFT", id: n.id, patientId: n.patientId, patientName: n.patientName, detail: n.authorName, at: null, due: dayOf(n.createdAt) });
  }
  const order = FIRST[who.role];
  todo.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || b.daysLate - a.daysLate || (a.at ?? "").localeCompare(b.at ?? ""));

  return {
    date, visits, todo,
    seen: visits.filter((b) => b.state === "COMPLETED").length,
    billed: bills.filter((b) => dayOf(b.createdAt) === date && billOfDoctor(b)).reduce((sum, b) => sum + b.total, 0),
    collected: bills.filter((b) => b.paidAt && dayOf(b.paidAt) === date && billOfDoctor(b)).reduce((sum, b) => sum + b.total, 0),
  };
}
