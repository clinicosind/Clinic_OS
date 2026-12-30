// Courses, bills and "My day", tested against the real database rules.
import assert from "node:assert/strict";
import test from "node:test";

import { billProblem, upiLink } from "@saarthi/core/domain/billing";
import { nextSessionOn } from "@saarthi/core/domain/courses";
import { buildDay } from "@saarthi/core/domain/day";
import { addDaysToIstDate, buildIstIso, formatIstFullDate, getIstDateKey } from "@saarthi/core/domain/ist-time";
import { missedIncome } from "@saarthi/core/domain/missed-income";
import { whatsappLink } from "@saarthi/core/domain/whatsapp";
import type { Booking } from "@saarthi/core/types";
import { applyMigrations, clientFor, openClinic, openDatabase, signIn, type Person } from "./helpers/clinic-db.ts";
import { agreed } from "./helpers/consent.ts";

const today = getIstDateKey();
const person = {
  fullName: "Suresh Test", phoneE164: "9000000001", age: 34, sex: "Male", preferredLanguage: "Hindi" as const,
  primarySpecialty: "DERMATOLOGY" as const, allergies: "", consent: agreed({ whatsapp: true }),
};
const must = <T,>(res: { ok: true; data: T } | { ok: false; error: string }): T => {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.data;
};
const code = (res: { ok: boolean; code?: string }) => (res.ok ? "saved" : res.code);
const open = async ({ repo }: Person) => must(await repo.loadAll());

/** A visit that has been seen today, with a patient. */
async function seenVisit(owner: Person) {
  const patient = must(await owner.repo.registerPatient(person, owner.actor));
  const doctor = must(await owner.repo.addDoctor({ displayName: "Dr Rakesh", specialty: "DERMATOLOGY", shiftLabel: "10:00 AM – 2:00 PM" }, owner.actor));
  const visit = must(await owner.repo.createBooking({
    patientId: patient.id, doctorId: doctor.id, patientName: patient.fullName, patientPhone: patient.phoneE164, doctorName: doctor.displayName,
    specialty: "DERMATOLOGY", startsAt: buildIstIso(today, "10:00"), endsAt: buildIstIso(today, "10:20"),
    state: "CONFIRMED", source: "STAFF", visitType: "New patient", language: "Hindi", intent: "Rash",
  }, owner.actor));
  must(await owner.repo.updateBookingStatus(visit.id, "COMPLETED", owner.actor));
  return { patient, doctor, visit };
}

test("a seen visit stays on My day until it is billed and paid", async () => {
  const { owner } = await openClinic();
  const { patient, visit } = await seenVisit(owner);
  const kinds = async () => {
    const day = buildDay(await open(owner), { role: "ADMINISTRATOR", seesBills: true });
    return { list: day.todo.map((i) => i.kind), billed: day.billed, collected: day.collected, seen: day.seen };
  };
  assert.deepEqual(await kinds(), { list: ["UNBILLED"], billed: 0, collected: 0, seen: 1 });
  const bill = must(await owner.repo.createBill({
    patientId: patient.id, bookingId: visit.id, items: [{ label: "Consultation", amount: 500 }, { label: "Peel", amount: 1500 }], discount: 200,
  }, owner.actor));
  assert.deepEqual([bill.billNo, bill.total, bill.state], [1, 1800, "UNPAID"]);
  assert.deepEqual(await kinds(), { list: ["UNPAID"], billed: 1800, collected: 0, seen: 1 });
  must(await owner.repo.markBillPaid(bill.id, "UPI", owner.actor));
  assert.deepEqual(await kinds(), { list: [], billed: 1800, collected: 1800, seen: 1 });
  assert.equal(code(await owner.repo.markBillPaid(bill.id, "CASH", owner.actor)), "BILL_CLOSED");
});

test("one visit gets one bill, a free visit is saved as no charge, and numbers follow each other", async () => {
  const { owner } = await openClinic();
  const { patient, visit } = await seenVisit(owner);
  const make = (bookingId: string | null, amount: number) => owner.repo.createBill({ patientId: patient.id, bookingId, items: [{ label: "Visit", amount }], discount: 0 }, owner.actor);
  const free = must(await make(visit.id, 0));
  assert.equal(free.state, "NO_CHARGE");
  assert.equal(code(await make(visit.id, 500)), "BILL_EXISTS");
  assert.equal(must(await make(null, 300)).billNo, 2);
  must(await owner.repo.cancelBill(free.id, "Wrong visit", owner.actor));
  assert.equal(must(await make(visit.id, 500)).billNo, 3, "a cancelled number is not used again");
});

test("the database adds up the bill and refuses bad lines when the app is skipped", async () => {
  const { db, owner } = await openClinic();
  const { patient, visit } = await seenVisit(owner);
  const api = clientFor(db, "owner");
  const call = async (items: unknown, discount = 0) =>
    (await api.rpc("create_bill", { p_patient_id: patient.id, p_booking_id: visit.id, p_items: JSON.stringify(items), p_discount: discount })).error?.message ?? "saved";
  for (const bad of [[], [{ label: "", amount: 5 }], [{ label: "x", amount: -5 }], [{ label: "x", amount: 1.5 }], [{ label: "x", amount: "5; drop" }], { label: "x" }])
    assert.match(await call(bad), /BILL_LINES/, JSON.stringify(bad));
  assert.match(await call([{ label: "x", amount: 100 }], 101), /BILL_DISCOUNT/);
  assert.match((await api.from("bills").insert({ clinic_id: patient.clinicId, bill_no: 9 })).error?.message ?? "", /permission denied/);
  assert.equal(await call([{ label: "x", amount: 100, total: 1 }]), "saved");
  assert.match((await api.from("bills").update({ total: 1 }).eq("bill_no", 1)).error?.message ?? "", /permission denied/);
});

test("follow-up staff see no bills, reception can't cancel one, and another clinic sees nothing", async () => {
  const { db, owner, staff: [reception, caller] } = await openClinic("RECEPTIONIST", "FOLLOWUP_STAFF");
  const { patient, visit } = await seenVisit(owner);
  const input = { patientId: patient.id, bookingId: visit.id, items: [{ label: "Visit", amount: 500 }], discount: 0 };
  assert.equal(code(await caller.repo.createBill(input, caller.actor)), "BILL_NOT_ALLOWED");
  const bill = must(await reception.repo.createBill(input, reception.actor));
  assert.equal(code(await reception.repo.cancelBill(bill.id, "Mistake", reception.actor)), "BILL_NOT_ALLOWED");
  assert.equal((await open(caller)).bills.length, 0);
  const course = must(await reception.repo.startCourse({ patientId: patient.id, name: "Laser", totalSessions: 6, gapDays: 28, startsOn: today }, reception.actor));
  const stranger = clientFor(db, "stranger");
  for (const table of ["bills", "treatment_courses", "course_sessions"]) assert.deepEqual((await stranger.from(table).select("*")).data, [], table);
  assert.match((await stranger.rpc("change_course", { p_course_id: course.id, p_change: "DONE" })).error?.message ?? "", /COURSE_NOT_ALLOWED/);
  assert.match((await stranger.rpc("mark_bill_paid", { p_bill_id: bill.id, p_paid_by: "CASH" })).error?.message ?? "", /BILL_NOT_ALLOWED/);
});

test("a course counts sessions, can't count one day twice, and a wrong tap can be undone", async () => {
  const { owner } = await openClinic();
  const patient = must(await owner.repo.registerPatient(person, owner.actor));
  const course = must(await owner.repo.startCourse({ patientId: patient.id, name: "Peel", totalSessions: 1, gapDays: 21, startsOn: addDaysToIstDate(today, -3) }, owner.actor));
  const list = async () => buildDay(await open(owner), { role: "RECEPTIONIST", seesBills: true }).todo.map((i) => [i.kind, i.detail, i.daysLate]);
  assert.deepEqual(await list(), [["SESSION", "Peel 1/1", 3]]);
  const done = must(await owner.repo.changeCourse(course.id, "DONE", owner.actor));
  assert.deepEqual([done.state, done.sessionsDone, done.lastSessionOn], ["FINISHED", 1, today]);
  assert.deepEqual(await list(), []);
  const undone = must(await owner.repo.changeCourse(course.id, "UNDO", owner.actor));
  assert.deepEqual([undone.state, undone.sessionsDone, undone.lastSessionOn], ["ACTIVE", 0, null]);
  const long = must(await owner.repo.startCourse({ patientId: patient.id, name: "Laser", totalSessions: 6, gapDays: 28, startsOn: today }, owner.actor));
  const once = must(await owner.repo.changeCourse(long.id, "DONE", owner.actor));
  assert.equal(nextSessionOn(once), addDaysToIstDate(today, 28));
  assert.equal(code(await owner.repo.changeCourse(long.id, "DONE", owner.actor)), "COURSE_DONE_TODAY");
  must(await owner.repo.changeCourse(long.id, "STOP", owner.actor));
  assert.equal(code(await owner.repo.changeCourse(long.id, "DONE", owner.actor)), "COURSE_ENDED");
});

test("a late session leaves the list once the patient has a booking", async () => {
  const { owner } = await openClinic();
  const { patient, doctor } = await seenVisit(owner);
  must(await owner.repo.startCourse({ patientId: patient.id, name: "Laser", totalSessions: 6, gapDays: 28, startsOn: today }, owner.actor));
  const sessions = async () => buildDay(await open(owner), { role: "RECEPTIONIST", seesBills: true }).todo.filter((i) => i.kind === "SESSION").length;
  assert.equal(await sessions(), 1);
  const next = addDaysToIstDate(today, 1);
  must(await owner.repo.createBooking({
    patientId: patient.id, doctorId: doctor.id, patientName: patient.fullName, patientPhone: patient.phoneE164, doctorName: doctor.displayName,
    specialty: "DERMATOLOGY", startsAt: buildIstIso(next, "10:00"), endsAt: buildIstIso(next, "10:20"),
    state: "CONFIRMED", source: "STAFF", visitType: "Follow-up", language: "Hindi", intent: "Laser",
  }, owner.actor));
  assert.equal(await sessions(), 0);
});

test("each role sees its own work first, and one doctor's day leaves out the others", () => {
  const at = (hhmm: string) => buildIstIso(today, hhmm);
  const booking = (id: string, changes: Partial<Booking>) => ({
    id, patientId: `p-${id}`, doctorId: "d1", patientName: id, doctorName: "Dr Rakesh", startsAt: at("10:00"), endsAt: at("10:20"), state: "CONFIRMED", checkedIn: false, ...changes,
  }) as Booking;
  const clinic = {
    bookings: [booking("waiting", { checkedIn: true }), booking("new", { state: "REVIEW_REQUESTED", doctorId: "d2" }), booking("seen", { state: "COMPLETED" })],
    bills: [], courses: [], followUps: [], notes: [], patients: [],
  };
  const first = (role: "DOCTOR" | "RECEPTIONIST" | "ADMINISTRATOR") => buildDay(clinic, { role, seesBills: true }).todo[0].kind;
  assert.deepEqual([first("DOCTOR"), first("RECEPTIONIST"), first("ADMINISTRATOR")], ["WAITING", "APPROVE", "UNBILLED"]);
  assert.deepEqual(buildDay(clinic, { role: "DOCTOR", seesBills: true }, { doctorId: "d2" }).todo.map((i) => i.id), ["new"]);
  assert.ok(buildDay(clinic, { role: "FOLLOWUP_STAFF", seesBills: false }).todo.every((i) => i.kind !== "UNBILLED"));
});

test("no visit drops off My day before someone says what happened to it", () => {
  const day = (offset: number, hhmm = "10:00") => buildIstIso(addDaysToIstDate(today, offset), hhmm);
  const booking = (id: string, offset: number, changes: Partial<Booking> = {}) => ({
    id, patientId: `p-${id}`, doctorId: "d1", patientName: id, doctorName: "Dr Rakesh", startsAt: day(offset), endsAt: day(offset, "10:20"), state: "CONFIRMED", checkedIn: false, ...changes,
  }) as Booking;
  const clinic = {
    bookings: [
      booking("forgotten", -1), booking("left waiting", -1, { checkedIn: true }), booking("over", 0), booking("too old", -8),
      booking("asked for tomorrow", 1, { state: "REVIEW_REQUESTED" }), booking("booked tomorrow", 1), booking("walk-in", 0, { state: "COMPLETED", patientId: null }),
    ],
    bills: [], courses: [], followUps: [], notes: [], patients: [],
  };
  const list = (now: string) => buildDay(clinic, { role: "RECEPTIONIST", seesBills: true }, { now }).todo.map((i) => `${i.kind} ${i.id}`).sort();
  const always = ["APPROVE asked for tomorrow", "UNBILLED walk-in", "UNCLOSED forgotten", "UNCLOSED left waiting"];
  assert.deepEqual(list(day(0, "10:10")), always, "a visit is not questioned while it may still happen");
  assert.deepEqual(list(day(0, "10:30")), [...always, "UNCLOSED over"]);
});

test("a walk-in's visit can be marked seen, tied to a record, billed, and a wrong tap undone", async () => {
  const { owner, staff: [reception] } = await openClinic("RECEPTIONIST");
  const doctor = must(await owner.repo.addDoctor({ displayName: "Dr Rakesh", specialty: "DERMATOLOGY", shiftLabel: "10:00 AM – 2:00 PM" }, owner.actor));
  const visit = must(await reception.repo.createBooking({
    patientId: null, doctorId: doctor.id, patientName: "Suresh Test", patientPhone: "9000000001", doctorName: doctor.displayName,
    specialty: "DERMATOLOGY", startsAt: buildIstIso(today, "10:00"), endsAt: buildIstIso(today, "10:20"),
    state: "CONFIRMED", source: "STAFF", visitType: "Walk-in", language: "Hindi", intent: "Rash",
  }, reception.actor));
  must(await reception.repo.updateBookingStatus(visit.id, "COMPLETED", reception.actor));
  assert.equal(must(await reception.repo.updateBookingStatus(visit.id, "CONFIRMED", reception.actor)).state, "CONFIRMED");
  must(await reception.repo.updateBookingStatus(visit.id, "COMPLETED", reception.actor));
  const patient = must(await reception.repo.registerPatient(person, reception.actor));
  assert.equal(code(await reception.repo.linkBookingPatient(visit.id, "00000000-0000-4000-8000-000000000000", reception.actor)), "NOT_FOUND");
  assert.equal(must(await reception.repo.linkBookingPatient(visit.id, patient.id, reception.actor)).patientId, patient.id);
  must(await reception.repo.createBill({ patientId: patient.id, bookingId: visit.id, items: [{ label: "Visit", amount: 500 }], discount: 0 }, reception.actor));
});

test("a clinic already in use keeps its patients and can bill after both updates", async () => {
  const db = await openDatabase("202612290001");
  await db.exec("reset role");
  await db.exec(`
    insert into public.clinics (id, name, created_by) values ('00000000-0000-4000-8000-000000000001', 'Old clinic', 'owner');
    insert into public.clinic_memberships (clinic_id, user_id, role, is_owner)
      values ('00000000-0000-4000-8000-000000000001', 'owner', 'ADMINISTRATOR', true);
    insert into public.patients (clinic_id, created_by, full_name, phone_e164, whatsapp_consent)
      values ('00000000-0000-4000-8000-000000000001', 'owner', 'Mahesh Old', '+919000000009', true);
  `);
  await applyMigrations(db, "202612290001");
  await db.exec("set role authenticated");
  const owner = signIn(db, "owner");
  const clinic = must(await owner.loadAll());
  assert.deepEqual(clinic.patients.map((p) => p.fullName), ["Mahesh Old"]);
  const actor = { id: "owner", name: "Owner", role: "ADMINISTRATOR" as const, isOwner: true, isDoctor: false };
  const bill = must(await owner.createBill({ patientId: clinic.patients[0].id, bookingId: null, items: [{ label: "Visit", amount: 400 }], discount: 0 }, actor));
  assert.equal(bill.billNo, 1);
});

test("only an administrator can change where patients pay, and each change is logged", async () => {
  const { owner, staff: [reception] } = await openClinic("RECEPTIONIST");
  const details = { address: "12 MG Road, Pune", phone: "020 1234 5678", upiId: "suresh.skin@okbank" };
  assert.equal(code(await reception.repo.savePrintDetails(details, reception.actor)), "FORBIDDEN_ROLE");
  assert.equal(code(await owner.repo.savePrintDetails({ ...details, upiId: "not a upi id" }, owner.actor)), "INVALID_UPI");
  must(await owner.repo.savePrintDetails(details, owner.actor));
  const clinic = await open(owner);
  assert.deepEqual(clinic.printDetails, details);
  assert.deepEqual(clinic.auditLog.filter((e) => e.action === "clinic.upi_changed").map((e) => e.metadata), [{ from: "", to: details.upiId }]);
});

test("payment and WhatsApp links carry only what they must", () => {
  const link = upiLink({ name: "Suresh & Sons Clinic", upiId: "suresh@okbank" }, { total: 1800, billNo: 7 })!;
  assert.equal(link, "upi://pay?pa=suresh@okbank&pn=Suresh%20%26%20Sons%20Clinic&am=1800.00&cu=INR&tn=Bill%207");
  assert.equal(upiLink({ name: "x", upiId: "" }, { total: 1800, billNo: 7 }), null);
  const consent = { granted: true, noticeVersion: "v1", givenBy: "PATIENT" as const, guardianName: "", guardianRelation: "", recordedByName: "Suresh", recordedAt: "2026-12-29T10:00:00Z" };
  const patient = { phoneE164: "+919000000001", whatsappConsent: true, consent, preferredLanguage: "English" as const };
  assert.match(whatsappLink(patient, "Suresh Skin Clinic")!, /^https:\/\/wa\.me\/919000000001\?text=Hello/);
  assert.equal(whatsappLink({ ...patient, whatsappConsent: false }, "x"), null, "no message without agreement");
  assert.equal(whatsappLink({ ...patient, consent: null }, "x"), null, "an old setting with no saved agreement is not an agreement");
  assert.equal(whatsappLink({ ...patient, consent: { ...consent, granted: false } }, "x"), null, "withdrawn");
  assert.match(billProblem([{ label: "x", amount: 1.5 }], 0)!, /whole rupees/);
});

test("printed dates carry the year, on India's calendar", () => {
  assert.equal(formatIstFullDate("2026-12-31T19:00:00Z"), "1 Jan 2027");
});

test("the missed income figure is plain arithmetic on the clinic's own numbers", () => {
  const input = { unbilledVisitsPerWeek: 3, averageBill: 800, missedSessionsPerMonth: 6, sessionPrice: 2500, lostFollowUpsPerMonth: 10 };
  assert.deepEqual(missedIncome(input), { unbilled: 10_400, sessions: 15_000, followUps: 8_000, day: 1_098, month: 33_400, year: 400_800 });
  assert.equal(missedIncome({ ...input, averageBill: NaN, sessionPrice: -1 }).month, 0);
});
