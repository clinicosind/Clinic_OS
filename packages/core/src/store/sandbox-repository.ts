import type {
  ActionResult,
  AuditEntry,
  Bill,
  Booking,
  ClinicAutomationRules,
  ConsultationNote,
  Doctor,
  DoctorStatus,
  FollowUpStatus,
  FollowUpTask,
  Patient,
  PaymentMethod,
  ClinicPrintDetails,
  Specialty,
  StaffInvitation,
  StaffRole,
  TreatmentCourse,
} from "../types.ts";
import {
  isValidBookingTransition,
  validateBookingSlot,
} from "../domain/bookings.ts";
import {
  addDaysToIstDate,
  addMinutesToIso,
  buildIstIso,
  getIstDateKey,
  isValidPhone,
  normalizeIndianPhone,
} from "../domain/ist-time.ts";
import { consentProblem, registrationConsentProblem, type ConsentChoice } from "../domain/consent.ts";
import { billProblem, billTotal, isUpiId } from "../domain/billing.ts";
import { courseProblem, type CourseInput } from "../domain/courses.ts";
import type { PatientDetails } from "../domain/patients.ts";
import { computeNoteContentHash, validateNoteForSign } from "../domain/notes.ts";
import {
  canApproveBookings,
  canBill,
  canCancelBills,
  canInviteStaff,
  canManageAutomationRules,
  canManageDoctors,
} from "../domain/permissions.ts";
import {
  DEFAULT_AUTOMATION_RULES,
  type ActorContext,
  type ClinicRepository,
  type ClinicSnapshot,
  type CourseChange,
  type CreateBillInput,
  type CreateBookingInput,
  type CreateFollowUpInput,
  type RegisterPatientInput,
  type SaveNoteInput,
} from "./clinic-repository.ts";

const ACCENTS: readonly Doctor["accent"][] = [
  "mint",
  "blue",
  "amber",
  "violet",
  "rose",
];

function computeInitials(name: string): string {
  return name
    .replace(/^Dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "DR";
}

/** A family can share a number, so a person is a number and a name. */
const samePerson = (p: Patient, phone: string, name: string) =>
  p.phoneE164 === phone && p.fullName.trim().toLowerCase() === name.trim().toLowerCase();

const NOT_ALLOWED = { ok: false, code: "FORBIDDEN_ROLE", error: "Your role can't do this." } as const;

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(16).slice(2, 10);
  return `${prefix}-${rand}`;
}

export function buildEmptySandboxSnapshot(
  clinicName = "Saarthi Clinic",
  role: StaffRole = "ADMINISTRATOR",
): ClinicSnapshot {
  return {
    workspace: {
      clinicId: "sandbox-clinic-1",
      clinicName,
      timezone: "Asia/Kolkata",
      role,
      isOwner: role === "ADMINISTRATOR",
      isDoctor: false,
    },
    doctors: [],
    patients: [],
    bookings: [],
    notes: [],
    followUps: [],
    invitations: [],
    auditLog: [],
    automationRules: { ...DEFAULT_AUTOMATION_RULES },
    courses: [],
    bills: [],
    printDetails: { address: "", phone: "", upiId: "" },
  };
}

/** Where the sandbox is kept between visits: the browser's or the phone's own storage. */
export type SandboxStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export function createSandboxRepository(options?: {
  /** Builds the example clinic. Without it the clinic starts empty. */
  seed?: typeof buildEmptySandboxSnapshot;
  storage?: SandboxStorage;
  storageKey?: string;
  clinicName?: string;
  role?: StaffRole;
}): ClinicRepository & {
  resetDemo(): ClinicSnapshot;
} {
  const { storage, storageKey } = options ?? {};
  const buildDemo = options?.seed ?? buildEmptySandboxSnapshot;
  const clinicName = options?.clinicName ?? "Saarthi Clinic";
  const initialRole = options?.role ?? "ADMINISTRATOR";
  const idempotencyMap = new Map<string, string>();

  function loadInitial(): ClinicSnapshot {
    if (storage && storageKey) {
      try {
        const raw = storage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as ClinicSnapshot;
          if (parsed && parsed.workspace && Array.isArray(parsed.bookings)) {
            return {
              ...buildEmptySandboxSnapshot(clinicName, initialRole),
              ...parsed,
              workspace: {
                ...parsed.workspace,
                clinicName,
                role: initialRole,
                isOwner: initialRole === "ADMINISTRATOR",
                isDoctor: false,
              },
            };
          }
        }
      } catch {
        // fall through to fresh seed
      }
    }
    return buildDemo(clinicName, initialRole);
  }

  let state: ClinicSnapshot = loadInitial();

  function persist() {
    if (!storage || !storageKey) return;
    try {
      storage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // ignore storage quota errors in sandbox
    }
  }

  function recordAudit(
    actor: ActorContext,
    action: string,
    entityType: string,
    entityId: string,
    metadata: Record<string, unknown> = {},
  ) {
    const entry: AuditEntry = {
      id: makeId("aud"),
      clinicId: state.workspace.clinicId,
      actorId: actor.id,
      actorName: actor.name,
      action,
      entityType,
      entityId,
      metadata,
      occurredAt: new Date().toISOString(),
    };
    state = { ...state, auditLog: [entry, ...state.auditLog].slice(0, 150) };
  }

  /** The patient with this answer saved. The demo keeps only the latest one. */
  function withConsent(patient: Patient, choice: ConsentChoice, actor: ActorContext): Patient {
    recordAudit(actor, "patient.consent_recorded", "patient", patient.id, { treatment: choice.treatment, whatsapp: choice.whatsapp });
    return {
      ...patient,
      whatsappConsent: choice.whatsapp,
      consent: {
        granted: choice.treatment, noticeVersion: choice.noticeVersion, givenBy: choice.givenBy,
        guardianName: choice.guardianName.trim(), guardianRelation: choice.guardianRelation.trim(),
        recordedByName: actor.name, recordedAt: new Date().toISOString(),
      },
    };
  }

  return {
    async createClinic() {
      return { ok: true, data: structuredClone(state.workspace) };
    },

    // The phone's demo has no clinic settings.
    async renameClinic() {
      return { ok: false, error: "The demo clinic can't be renamed." };
    },

    async setOwnerIsDoctor() {
      return { ok: false, error: "In the demo, choose the Doctor role to sign notes." };
    },

    resetDemo() {
      idempotencyMap.clear();
      state = buildDemo(
        state.workspace.clinicName,
        state.workspace.role,
      );
      persist();
      return structuredClone(state);
    },

    async loadAll() {
      return { ok: true, data: structuredClone(state) };
    },

    async createBooking(
      input: CreateBookingInput,
      actor: ActorContext,
    ): Promise<ActionResult<Booking>> {
      if (input.idempotencyKey && idempotencyMap.has(input.idempotencyKey)) {
        const existingId = idempotencyMap.get(input.idempotencyKey);
        const existing = state.bookings.find((b) => b.id === existingId);
        if (existing) return { ok: true, data: structuredClone(existing) };
      }

      const doctor =
        state.doctors.find((d) => d.id === input.doctorId && d.active) ?? null;
      const check = validateBookingSlot({
        doctor,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        existingBookings: state.bookings,
      });
      if (!check.ok) {
        return { ok: false, error: check.error, code: check.code };
      }

      const now = new Date().toISOString();
      const created: Booking = {
        id: makeId("bk"),
        clinicId: state.workspace.clinicId,
        patientId: input.patientId,
        doctorId: input.doctorId,
        patientName: input.patientName.trim(),
        patientPhone: normalizeIndianPhone(input.patientPhone),
        doctorName: doctor?.displayName ?? input.doctorName,
        specialty: doctor?.specialty ?? input.specialty,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        state: input.state,
        source: input.source,
        visitType: input.visitType,
        language: input.language,
        intent: input.intent.trim(),
        confidence: input.confidence ?? 100,
        checkedIn: false,
        rejectionReason: null,
        notificationStatus: "NOT_SENT",
        reviewedBy: input.state === "CONFIRMED" ? actor.id : null,
        reviewedAt: input.state === "CONFIRMED" ? now : null,
        createdAt: now,
      };

      state = {
        ...state,
        bookings: [...state.bookings, created].sort((a, b) =>
          a.startsAt.localeCompare(b.startsAt),
        ),
      };
      if (input.idempotencyKey) {
        idempotencyMap.set(input.idempotencyKey, created.id);
      }
      recordAudit(actor, "booking.created", "booking", created.id, {
        state: created.state,
        doctorName: created.doctorName,
        startsAt: created.startsAt,
      });
      persist();
      return { ok: true, data: structuredClone(created) };
    },

    async approveBooking(bookingId: string, actor: ActorContext) {
      if (!canApproveBookings(actor.role)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Your role cannot approve clinic bookings.",
        };
      }
      const existing = state.bookings.find((b) => b.id === bookingId);
      if (!existing) {
        return { ok: false, code: "NOT_FOUND", error: "Booking not found." };
      }
      if (!isValidBookingTransition(existing.state, "CONFIRMED")) {
        return {
          ok: false,
          code: "INVALID_TRANSITION",
          error: `Cannot approve a booking in ${existing.state} state.`,
        };
      }
      const doctor =
        state.doctors.find((d) => d.id === existing.doctorId && d.active) ?? null;
      const check = validateBookingSlot({
        doctor,
        startsAt: existing.startsAt,
        endsAt: existing.endsAt,
        existingBookings: state.bookings,
        ignoreBookingId: existing.id,
      });
      if (!check.ok) {
        return { ok: false, error: check.error, code: check.code };
      }

      const now = new Date().toISOString();
      const updated: Booking = {
        ...existing,
        state: "CONFIRMED",
        rejectionReason: null,
        reviewedBy: actor.id,
        reviewedAt: now,
        notificationStatus: "NOT_SENT",
      };
      state = {
        ...state,
        bookings: state.bookings.map((b) => (b.id === bookingId ? updated : b)),
      };
      recordAudit(actor, "booking.approved", "booking", bookingId, {
        patientName: updated.patientName,
        doctorName: updated.doctorName,
        startsAt: updated.startsAt,
      });
      persist();
      return { ok: true, data: structuredClone(updated) };
    },

    async rejectBooking(bookingId: string, reason: string, actor: ActorContext) {
      if (!canApproveBookings(actor.role)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Your role cannot reject clinic bookings.",
        };
      }
      const existing = state.bookings.find((b) => b.id === bookingId);
      if (!existing) {
        return { ok: false, code: "NOT_FOUND", error: "Booking not found." };
      }
      if (!isValidBookingTransition(existing.state, "REJECTED")) {
        return {
          ok: false,
          code: "INVALID_TRANSITION",
          error: `Cannot reject a booking in ${existing.state} state.`,
        };
      }
      const updated: Booking = {
        ...existing,
        state: "REJECTED",
        rejectionReason: reason.trim() || "Rejected by clinic staff",
        reviewedBy: actor.id,
        reviewedAt: new Date().toISOString(),
      };
      state = {
        ...state,
        bookings: state.bookings.map((b) => (b.id === bookingId ? updated : b)),
      };
      recordAudit(actor, "booking.rejected", "booking", bookingId, {
        reason: updated.rejectionReason,
      });
      persist();
      return { ok: true, data: structuredClone(updated) };
    },

    async returnBookingToReview(bookingId: string, actor: ActorContext) {
      if (!canApproveBookings(actor.role)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Your role cannot reopen booking reviews.",
        };
      }
      const existing = state.bookings.find((b) => b.id === bookingId);
      if (!existing) {
        return { ok: false, code: "NOT_FOUND", error: "Booking not found." };
      }
      if (!isValidBookingTransition(existing.state, "REVIEW_REQUESTED")) {
        return {
          ok: false,
          code: "INVALID_TRANSITION",
          error: `Completed bookings cannot be returned to review.`,
        };
      }
      const updated: Booking = {
        ...existing,
        state: "REVIEW_REQUESTED",
        rejectionReason: null,
        reviewedBy: null,
        reviewedAt: null,
      };
      state = {
        ...state,
        bookings: state.bookings.map((b) => (b.id === bookingId ? updated : b)),
      };
      recordAudit(actor, "booking.returned_to_review", "booking", bookingId);
      persist();
      return { ok: true, data: structuredClone(updated) };
    },

    async rescheduleBooking(
      bookingId: string,
      next: { doctorId: string; startsAt: string; endsAt: string; approve?: boolean },
      actor: ActorContext,
    ) {
      const existing = state.bookings.find((b) => b.id === bookingId);
      if (!existing) {
        return { ok: false, code: "NOT_FOUND", error: "Booking not found." };
      }
      const doctor =
        state.doctors.find((d) => d.id === next.doctorId && d.active) ?? null;
      if (!doctor) {
        return { ok: false, code: "NOT_FOUND", error: "Selected doctor not found." };
      }
      const check = validateBookingSlot({
        doctor,
        startsAt: next.startsAt,
        endsAt: next.endsAt,
        existingBookings: state.bookings,
        ignoreBookingId: bookingId,
      });
      if (!check.ok) {
        return { ok: false, error: check.error, code: check.code };
      }

      const now = new Date().toISOString();
      const updated: Booking = {
        ...existing,
        doctorId: doctor.id,
        doctorName: doctor.displayName,
        specialty: doctor.specialty,
        startsAt: next.startsAt,
        endsAt: next.endsAt,
        state: next.approve ? "CONFIRMED" : existing.state,
        reviewedBy: next.approve ? actor.id : existing.reviewedBy,
        reviewedAt: next.approve ? now : existing.reviewedAt,
        notificationStatus: existing.notificationStatus,
      };
      state = {
        ...state,
        bookings: state.bookings
          .map((b) => (b.id === bookingId ? updated : b))
          .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
      };
      recordAudit(actor, "booking.rescheduled", "booking", bookingId, {
        doctorName: doctor.displayName,
        startsAt: next.startsAt,
        approved: Boolean(next.approve),
      });
      persist();
      return { ok: true, data: structuredClone(updated) };
    },

    async updateBookingStatus(
      bookingId: string,
      nextState: "CONFIRMED" | "COMPLETED" | "CANCELLED",
      actor: ActorContext,
    ) {
      const existing = state.bookings.find((b) => b.id === bookingId);
      if (!existing) {
        return { ok: false, code: "NOT_FOUND", error: "Booking not found." };
      }
      if (!isValidBookingTransition(existing.state, nextState)) {
        return {
          ok: false,
          code: "INVALID_TRANSITION",
          error: `Cannot move booking from ${existing.state} to ${nextState}.`,
        };
      }
      const updated: Booking = { ...existing, state: nextState };
      state = {
        ...state,
        bookings: state.bookings.map((b) => (b.id === bookingId ? updated : b)),
      };
      recordAudit(actor, `booking.${nextState.toLowerCase()}`, "booking", bookingId);
      persist();
      return { ok: true, data: structuredClone(updated) };
    },

    async linkBookingPatient(bookingId: string, patientId: string, actor: ActorContext) {
      const existing = state.bookings.find((b) => b.id === bookingId);
      if (!existing || !state.patients.some((p) => p.id === patientId)) {
        return { ok: false, code: "NOT_FOUND", error: "Patient not found." };
      }
      const updated: Booking = { ...existing, patientId };
      state = { ...state, bookings: state.bookings.map((b) => (b.id === bookingId ? updated : b)) };
      recordAudit(actor, "booking.patient_linked", "booking", bookingId);
      persist();
      return { ok: true, data: structuredClone(updated) };
    },

    async toggleBookingCheckIn(
      bookingId: string,
      checkedIn: boolean,
      actor: ActorContext,
    ) {
      const existing = state.bookings.find((b) => b.id === bookingId);
      if (!existing) {
        return { ok: false, code: "NOT_FOUND", error: "Booking not found." };
      }
      const updated: Booking = { ...existing, checkedIn };
      state = {
        ...state,
        bookings: state.bookings.map((b) => (b.id === bookingId ? updated : b)),
      };
      recordAudit(
        actor,
        checkedIn ? "booking.checked_in" : "booking.check_in_reverted",
        "booking",
        bookingId,
      );
      persist();
      return { ok: true, data: structuredClone(updated) };
    },

    async registerPatient(input: RegisterPatientInput, actor: ActorContext) {
      const normalizedPhone = normalizeIndianPhone(input.phoneE164);
      if (!isValidPhone(normalizedPhone)) {
        return {
          ok: false,
          code: "INVALID_PHONE",
          error: "Enter a valid 10-digit Indian mobile number or E.164 number.",
        };
      }
      const duplicate = state.patients.find((p) => samePerson(p, normalizedPhone, input.fullName));
      if (duplicate) {
        return {
          ok: false,
          code: "DUPLICATE_PATIENT",
          error: `${duplicate.fullName} is already registered with ${normalizedPhone}.`,
        };
      }
      const problem = registrationConsentProblem(input.consent, input.age);
      if (problem) return { ok: false, ...problem };
      const details: Patient = {
        id: makeId("pt"),
        clinicId: state.workspace.clinicId,
        fullName: input.fullName.trim(),
        phoneE164: normalizedPhone,
        age: input.age,
        sex: input.sex || "Not specified",
        preferredLanguage: input.preferredLanguage,
        primarySpecialty: input.primarySpecialty,
        allergies: input.allergies.trim() || "None reported",
        whatsappConsent: false,
        consent: null,
        lastVisitAt: null,
        createdAt: new Date().toISOString(),
      };
      const created = withConsent(details, input.consent, actor);
      state = { ...state, patients: [created, ...state.patients] };
      recordAudit(actor, "patient.registered", "patient", created.id, {
        fullName: created.fullName,
      });
      persist();
      return { ok: true, data: structuredClone(created) };
    },

    async startCourse(input: CourseInput, actor: ActorContext) {
      if (!canBill(actor.role, actor.isOwner)) return NOT_ALLOWED;
      const problem = courseProblem(input);
      if (problem) return { ok: false, code: "COURSE_INVALID", error: problem };
      const course: TreatmentCourse = {
        ...input, name: input.name.trim(), id: makeId("crs"), clinicId: state.workspace.clinicId,
        sessionsDone: 0, lastSessionOn: null, state: "ACTIVE", createdAt: new Date().toISOString(),
      };
      state = { ...state, courses: [course, ...state.courses] };
      recordAudit(actor, "course.started", "course", course.id);
      persist();
      return { ok: true, data: structuredClone(course) };
    },

    async changeCourse(courseId: string, change: CourseChange, actor: ActorContext) {
      const course = state.courses.find((c) => c.id === courseId);
      if (!course || !canBill(actor.role, actor.isOwner)) return NOT_ALLOWED;
      const today = getIstDateKey();
      if (change !== "UNDO" && course.state !== "ACTIVE") return { ok: false, code: "COURSE_ENDED", error: "This course has already ended." };
      if (change === "DONE" && course.lastSessionOn === today) return { ok: false, code: "COURSE_DONE_TODAY", error: "Today's session is already recorded." };
      if (change === "UNDO" && (course.sessionsDone === 0 || course.state === "STOPPED")) return { ok: false, code: "COURSE_NOTHING_TO_UNDO", error: "There is no session to undo." };
      const sessionsDone = course.sessionsDone + (change === "DONE" ? 1 : change === "UNDO" ? -1 : 0);
      const next: TreatmentCourse = {
        ...course, sessionsDone,
        // The example clinic keeps no list of past sessions, so an undo goes back to the planned day.
        lastSessionOn: change === "DONE" ? today : change === "STOP" ? course.lastSessionOn : sessionsDone === 0 ? null : addDaysToIstDate(today, -course.gapDays),
        state: change === "STOP" ? "STOPPED" : sessionsDone === course.totalSessions ? "FINISHED" : "ACTIVE",
      };
      state = { ...state, courses: state.courses.map((c) => (c.id === courseId ? next : c)) };
      recordAudit(actor, `course.${change.toLowerCase()}`, "course", courseId);
      persist();
      return { ok: true, data: structuredClone(next) };
    },

    async createBill(input: CreateBillInput, actor: ActorContext) {
      const patient = state.patients.find((p) => p.id === input.patientId);
      if (!patient || !canBill(actor.role, actor.isOwner)) return NOT_ALLOWED;
      const problem = billProblem(input.items, input.discount);
      if (problem) return { ok: false, code: "BILL_INVALID", error: problem };
      if (input.bookingId && state.bills.some((b) => b.bookingId === input.bookingId && b.state !== "CANCELLED")) {
        return { ok: false, code: "BILL_EXISTS", error: "This visit already has a bill." };
      }
      const total = billTotal(input.items, input.discount);
      const bill: Bill = {
        id: makeId("bill"), clinicId: state.workspace.clinicId, billNo: Math.max(0, ...state.bills.map((b) => b.billNo)) + 1,
        patientId: patient.id, patientName: patient.fullName, bookingId: input.bookingId, items: structuredClone(input.items),
        discount: input.discount, total, state: total === 0 ? "NO_CHARGE" : "UNPAID",
        paidBy: null, paidAt: null, cancelReason: null, createdAt: new Date().toISOString(),
      };
      state = { ...state, bills: [bill, ...state.bills] };
      recordAudit(actor, "bill.created", "bill", bill.id, { no: bill.billNo, total });
      persist();
      return { ok: true, data: structuredClone(bill) };
    },

    async markBillPaid(billId: string, paidBy: PaymentMethod, actor: ActorContext) {
      const bill = state.bills.find((b) => b.id === billId);
      if (!bill || !canBill(actor.role, actor.isOwner)) return NOT_ALLOWED;
      if (bill.state !== "UNPAID") return { ok: false, code: "BILL_CLOSED", error: "This bill is already paid or cancelled." };
      const next: Bill = { ...bill, state: "PAID", paidBy, paidAt: new Date().toISOString() };
      state = { ...state, bills: state.bills.map((b) => (b.id === billId ? next : b)) };
      recordAudit(actor, "bill.paid", "bill", billId, { no: bill.billNo, by: paidBy });
      persist();
      return { ok: true, data: structuredClone(next) };
    },

    async cancelBill(billId: string, reason: string, actor: ActorContext) {
      const bill = state.bills.find((b) => b.id === billId);
      if (!bill || !canCancelBills(actor.role, actor.isOwner)) return NOT_ALLOWED;
      if (bill.state === "CANCELLED") return { ok: false, code: "BILL_CLOSED", error: "This bill is already cancelled." };
      if (reason.trim().length < 3) return { ok: false, code: "BILL_REASON", error: "Say why the bill is cancelled." };
      const next: Bill = { ...bill, state: "CANCELLED", cancelReason: reason.trim() };
      state = { ...state, bills: state.bills.map((b) => (b.id === billId ? next : b)) };
      recordAudit(actor, "bill.cancelled", "bill", billId, { no: bill.billNo });
      persist();
      return { ok: true, data: structuredClone(next) };
    },

    async savePrintDetails(details: ClinicPrintDetails, actor: ActorContext) {
      if (!canInviteStaff(actor.role, actor.isOwner)) return NOT_ALLOWED;
      const clean = { address: details.address.trim(), phone: details.phone.trim(), upiId: details.upiId.trim() };
      if (clean.upiId && !isUpiId(clean.upiId)) return { ok: false, code: "INVALID_UPI", error: "Enter a UPI ID like clinicname@bank, or leave it empty." };
      state = { ...state, printDetails: clean };
      persist();
      return { ok: true, data: clean };
    },

    async recordConsent(patientId: string, choice: ConsentChoice, actor: ActorContext) {
      const existing = state.patients.find((p) => p.id === patientId);
      if (!existing) return { ok: false, code: "NOT_FOUND", error: "Patient not found." };
      const problem = consentProblem(choice, existing.age);
      if (problem) return { ok: false, ...problem };
      const updated = withConsent(existing, choice, actor);
      state = { ...state, patients: state.patients.map((p) => (p.id === patientId ? updated : p)) };
      persist();
      return { ok: true, data: structuredClone(updated) };
    },

    async updatePatient(
      patientId: string,
      patch: Partial<PatientDetails>,
      actor: ActorContext,
    ) {
      const existing = state.patients.find((p) => p.id === patientId);
      if (!existing) {
        return { ok: false, code: "NOT_FOUND", error: "Patient not found." };
      }
      const nextPhone = patch.phoneE164
        ? normalizeIndianPhone(patch.phoneE164)
        : existing.phoneE164;
      if (!isValidPhone(nextPhone)) {
        return {
          ok: false,
          code: "INVALID_PHONE",
          error: "Enter a valid phone number.",
        };
      }
      if (state.patients.some((p) => p.id !== patientId && samePerson(p, nextPhone, patch.fullName?.trim() || existing.fullName))) {
        return {
          ok: false,
          code: "DUPLICATE_PATIENT",
          error: "Another patient has this name and mobile number.",
        };
      }
      const updated: Patient = {
        ...existing,
        fullName: patch.fullName?.trim() || existing.fullName,
        phoneE164: nextPhone,
        age: patch.age !== undefined ? patch.age : existing.age,
        sex: patch.sex ?? existing.sex,
        preferredLanguage: patch.preferredLanguage ?? existing.preferredLanguage,
        primarySpecialty: patch.primarySpecialty ?? existing.primarySpecialty,
        allergies:
          patch.allergies !== undefined
            ? patch.allergies.trim() || "None reported"
            : existing.allergies,
      };
      state = {
        ...state,
        patients: state.patients.map((p) => (p.id === patientId ? updated : p)),
      };
      recordAudit(actor, "patient.updated", "patient", patientId);
      persist();
      return { ok: true, data: structuredClone(updated) };
    },

    async saveNoteDraft(input: SaveNoteInput, actor: ActorContext) {
      const now = new Date().toISOString();
      if (input.noteId) {
        const existing = state.notes.find((n) => n.id === input.noteId);
        if (!existing) {
          return { ok: false, code: "NOT_FOUND", error: "Draft note not found." };
        }
        if (existing.noteState === "APPROVED_LOCKED") {
          return {
            ok: false,
            code: "NOTE_LOCKED",
            error: "Signed clinical notes are immutable and cannot be edited.",
          };
        }
        const updated: ConsultationNote = {
          ...existing,
          patientId: input.patientId,
          bookingId: input.bookingId,
          patientName: input.patientName.trim(),
          specialty: input.specialty,
          chiefComplaint: input.chiefComplaint.trim(),
          workingDiagnosis: input.workingDiagnosis.trim(),
          prescription: input.prescription,
          followUpDate: input.followUpDate || null,
          followUpReason: input.followUpReason.trim(),
          followUpPriority: input.followUpPriority,
          updatedAt: now,
        };
        state = {
          ...state,
          notes: state.notes.map((n) => (n.id === existing.id ? updated : n)),
        };
        recordAudit(actor, "note.draft_updated", "consultation_note", updated.id);
        persist();
        return { ok: true, data: structuredClone(updated) };
      }

      const created: ConsultationNote = {
        id: makeId("note"),
        clinicId: state.workspace.clinicId,
        patientId: input.patientId,
        bookingId: input.bookingId,
        patientName: input.patientName.trim(),
        authorId: actor.id,
        authorName: actor.name,
        specialty: input.specialty,
        noteState: "DRAFT",
        chiefComplaint: input.chiefComplaint.trim(),
        workingDiagnosis: input.workingDiagnosis.trim(),
        prescription: input.prescription,
        followUpDate: input.followUpDate || null,
        followUpReason: input.followUpReason.trim(),
        followUpPriority: input.followUpPriority,
        approvedAt: null,
        signedBy: null,
        contentHash: null,
        createdAt: now,
        updatedAt: now,
      };
      state = { ...state, notes: [created, ...state.notes] };
      recordAudit(actor, "note.draft_saved", "consultation_note", created.id);
      persist();
      return { ok: true, data: structuredClone(created) };
    },

    async approveAndLockNote(input: SaveNoteInput, actor: ActorContext) {
      const validation = validateNoteForSign({
        role: actor.role,
        isOwner: actor.isOwner,
        isDoctor: actor.isDoctor,
        patientName: input.patientName,
        chiefComplaint: input.chiefComplaint,
        workingDiagnosis: input.workingDiagnosis,
      });
      if (!validation.ok) {
        return { ok: false, code: validation.code, error: validation.error };
      }

      const existing = input.noteId
        ? state.notes.find((n) => n.id === input.noteId)
        : undefined;
      if (existing && existing.noteState === "APPROVED_LOCKED") {
        return {
          ok: false,
          code: "NOTE_LOCKED",
          error: "This consultation note is already signed and locked.",
        };
      }

      const now = new Date().toISOString();
      const contentHash = await computeNoteContentHash({
        patientName: input.patientName,
        chiefComplaint: input.chiefComplaint,
        workingDiagnosis: input.workingDiagnosis,
        prescription: input.prescription,
        followUpDate: input.followUpDate,
      });

      const signedNote: ConsultationNote = {
        id: existing?.id ?? makeId("note"),
        clinicId: state.workspace.clinicId,
        patientId: input.patientId,
        bookingId: input.bookingId,
        patientName: input.patientName.trim(),
        authorId: existing?.authorId ?? actor.id,
        authorName: actor.name,
        specialty: input.specialty,
        noteState: "APPROVED_LOCKED",
        chiefComplaint: input.chiefComplaint.trim(),
        workingDiagnosis: input.workingDiagnosis.trim(),
        prescription: input.prescription,
        followUpDate: input.followUpDate || null,
        followUpReason: input.followUpReason.trim(),
        followUpPriority: input.followUpPriority,
        approvedAt: now,
        signedBy: actor.id,
        contentHash,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      const nextNotes = existing
        ? state.notes.map((n) => (n.id === existing.id ? signedNote : n))
        : [signedNote, ...state.notes];

      // Mark linked booking completed & update patient's lastVisitAt
      const nextBookings = input.bookingId
        ? state.bookings.map((b) =>
            b.id === input.bookingId ? { ...b, state: "COMPLETED" as const } : b,
          )
        : state.bookings;

      const matchedPatient = state.patients.find((p) => p.id === input.patientId);
      const nextPatients = input.patientId
        ? state.patients.map((p) =>
            p.id === input.patientId ? { ...p, lastVisitAt: now } : p,
          )
        : state.patients;

      let createdFollowUp: FollowUpTask | null = null;
      let nextFollowUps = state.followUps;
      if (input.followUpDate && state.automationRules.autoCreateFollowUpOnSign) {
        createdFollowUp = {
          id: makeId("fu"),
          clinicId: state.workspace.clinicId,
          patientId: input.patientId,
          doctorId: null,
          sourceNoteId: signedNote.id,
          patientName: signedNote.patientName,
          patientPhone: matchedPatient?.phoneE164 ?? "",
          doctorName: actor.name,
          reason:
            signedNote.followUpReason ||
            `Follow-up: ${signedNote.workingDiagnosis}`,
          dueAt: buildIstIso(input.followUpDate, "10:00"),
          state: "SCHEDULED",
          priority: signedNote.followUpPriority,
          channel: matchedPatient?.whatsappConsent ? "WHATSAPP" : "SMS",
          outreachNote: null,
          lastContactedAt: null,
          completedAt: null,
          createdAt: now,
        };
        nextFollowUps = [createdFollowUp, ...state.followUps];
      }

      state = {
        ...state,
        notes: nextNotes,
        bookings: nextBookings,
        patients: nextPatients,
        followUps: nextFollowUps,
      };
      recordAudit(actor, "note.approved_locked", "consultation_note", signedNote.id, {
        patientName: signedNote.patientName,
        contentHash: contentHash.slice(0, 12),
        followUpCreated: Boolean(createdFollowUp),
      });
      persist();
      return {
        ok: true,
        data: {
          note: structuredClone(signedNote),
          createdFollowUp: createdFollowUp ? structuredClone(createdFollowUp) : null,
        },
      };
    },

    async createFollowUp(input: CreateFollowUpInput, actor: ActorContext) {
      const cleanedReason = input.reason.trim();
      if (cleanedReason.length < 3) {
        return {
          ok: false,
          code: "INVALID_REASON",
          error: "Enter a clear follow-up care reason (at least 3 characters).",
        };
      }
      const created: FollowUpTask = {
        id: makeId("fu"),
        clinicId: state.workspace.clinicId,
        patientId: input.patientId,
        doctorId: input.doctorId,
        sourceNoteId: input.sourceNoteId ?? null,
        patientName: input.patientName.trim(),
        patientPhone: input.patientPhone,
        doctorName: input.doctorName,
        reason: cleanedReason,
        dueAt: input.dueAt,
        state: "SCHEDULED",
        priority: input.priority,
        channel: input.channel,
        outreachNote: null,
        lastContactedAt: null,
        completedAt: null,
        createdAt: new Date().toISOString(),
      };
      state = { ...state, followUps: [created, ...state.followUps] };
      recordAudit(actor, "followup.created", "follow_up_task", created.id, {
        patientName: created.patientName,
      });
      persist();
      return { ok: true, data: structuredClone(created) };
    },

    async updateFollowUpStatus(
      taskId: string,
      nextState: FollowUpStatus,
      actor: ActorContext,
      outreachNote?: string,
    ) {
      const existing = state.followUps.find((t) => t.id === taskId);
      if (!existing) {
        return { ok: false, code: "NOT_FOUND", error: "Follow-up task not found." };
      }
      const now = new Date().toISOString();
      const updated: FollowUpTask = {
        ...existing,
        state: nextState,
        outreachNote: outreachNote !== undefined ? outreachNote : existing.outreachNote,
        lastContactedAt:
          nextState === "CONTACTED" ? now : existing.lastContactedAt,
        completedAt:
          nextState === "COMPLETED" || nextState === "BOOKED"
            ? now
            : existing.completedAt,
      };
      state = {
        ...state,
        followUps: state.followUps.map((t) => (t.id === taskId ? updated : t)),
      };
      recordAudit(actor, `followup.${nextState.toLowerCase()}`, "follow_up_task", taskId);
      persist();
      return { ok: true, data: structuredClone(updated) };
    },

    async snoozeFollowUp(taskId: string, newDueAt: string, actor: ActorContext) {
      const existing = state.followUps.find((t) => t.id === taskId);
      if (!existing) {
        return { ok: false, code: "NOT_FOUND", error: "Follow-up task not found." };
      }
      const updated: FollowUpTask = {
        ...existing,
        dueAt: newDueAt,
        state: "SNOOZED",
      };
      state = {
        ...state,
        followUps: state.followUps.map((t) => (t.id === taskId ? updated : t)),
      };
      recordAudit(actor, "followup.snoozed", "follow_up_task", taskId, {
        newDueAt,
      });
      persist();
      return { ok: true, data: structuredClone(updated) };
    },

    async updateAutomationRules(
      rules: ClinicAutomationRules,
      actor: ActorContext,
    ) {
      if (!canManageAutomationRules(actor.role, actor.isOwner)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Only clinic administrators can edit follow-up automation rules.",
        };
      }
      state = { ...state, automationRules: { ...rules } };
      recordAudit(
        actor,
        "clinic.automation_rules_updated",
        "clinic_settings",
        state.workspace.clinicId,
        rules,
      );
      persist();
      return { ok: true, data: { ...rules } };
    },

    async addDoctor(
      input: { displayName: string; specialty: Specialty; shiftLabel: string },
      actor: ActorContext,
    ) {
      if (!canManageDoctors(actor.role, actor.isOwner)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Only clinic administrators and receptionists can add doctors.",
        };
      }
      const displayName = input.displayName.trim().startsWith("Dr ")
        ? input.displayName.trim()
        : `Dr ${input.displayName.trim()}`;
      const created: Doctor = {
        id: makeId("doc"),
        clinicId: state.workspace.clinicId,
        displayName,
        initials: computeInitials(displayName),
        specialty: input.specialty,
        shiftLabel: input.shiftLabel.trim() || "10:00 AM – 2:00 PM",
        status: "ON_TIME",
        active: true,
        accent: ACCENTS[state.doctors.length % ACCENTS.length],
      };
      state = { ...state, doctors: [...state.doctors, created] };
      recordAudit(actor, "doctor.added", "doctor", created.id, { displayName });
      persist();
      return { ok: true, data: structuredClone(created) };
    },

    async updateDoctor(
      doctorId: string,
      patch: { displayName?: string; specialty?: Specialty; shiftLabel?: string },
      actor: ActorContext,
    ) {
      if (!canManageDoctors(actor.role, actor.isOwner)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Only clinic administrators and receptionists can edit doctors.",
        };
      }
      const existing = state.doctors.find((d) => d.id === doctorId);
      if (!existing) {
        return { ok: false, code: "NOT_FOUND", error: "Doctor not found." };
      }
      const nextName = patch.displayName?.trim()
        ? patch.displayName.trim().startsWith("Dr ")
          ? patch.displayName.trim()
          : `Dr ${patch.displayName.trim()}`
        : existing.displayName;
      const updated: Doctor = {
        ...existing,
        displayName: nextName,
        initials: computeInitials(nextName),
        specialty: patch.specialty ?? existing.specialty,
        shiftLabel: patch.shiftLabel?.trim() || existing.shiftLabel,
      };
      state = {
        ...state,
        doctors: state.doctors.map((d) => (d.id === doctorId ? updated : d)),
      };
      recordAudit(actor, "doctor.updated", "doctor", doctorId, {
        displayName: nextName,
      });
      persist();
      return { ok: true, data: structuredClone(updated) };
    },

    async updateDoctorStatus(
      doctorId: string,
      status: DoctorStatus,
      actor: ActorContext,
    ) {
      if (!canManageDoctors(actor.role, actor.isOwner)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Your role cannot update doctor shift statuses.",
        };
      }
      const existing = state.doctors.find((d) => d.id === doctorId);
      if (!existing) {
        return { ok: false, code: "NOT_FOUND", error: "Doctor not found." };
      }
      const updated: Doctor = { ...existing, status };
      state = {
        ...state,
        doctors: state.doctors.map((d) => (d.id === doctorId ? updated : d)),
      };
      recordAudit(actor, "doctor.status_changed", "doctor", doctorId, { status });
      persist();
      return { ok: true, data: structuredClone(updated) };
    },

    async archiveDoctor(doctorId: string, actor: ActorContext) {
      if (!canManageDoctors(actor.role, actor.isOwner)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Your role cannot remove doctors.",
        };
      }
      const nowMs = Date.now();
      const activeFutureBookings = state.bookings.filter(
        (b) =>
          b.doctorId === doctorId &&
          (b.state === "CONFIRMED" || b.state === "REVIEW_REQUESTED") &&
          new Date(b.endsAt).getTime() > nowMs,
      );
      if (activeFutureBookings.length > 0) {
        return {
          ok: false,
          code: "DOCTOR_HAS_ACTIVE_BOOKINGS",
          error: `Reassign or cancel ${activeFutureBookings.length} upcoming appointment(s) before removing this doctor.`,
        };
      }
      state = {
        ...state,
        doctors: state.doctors.filter((d) => d.id !== doctorId),
      };
      recordAudit(actor, "doctor.archived", "doctor", doctorId);
      persist();
      return { ok: true, data: { id: doctorId } };
    },

    async inviteStaff(email: string, role: StaffRole, actor: ActorContext) {
      if (!canInviteStaff(actor.role, actor.isOwner)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Only clinic administrators can invite staff.",
        };
      }
      const normalizedEmail = email.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalizedEmail)) {
        return {
          ok: false,
          code: "INVALID_EMAIL",
          error: "Enter a valid staff email address.",
        };
      }
      const created: StaffInvitation = {
        id: makeId("inv"),
        clinicId: state.workspace.clinicId,
        email: normalizedEmail,
        role,
        status: "PENDING",
        createdAt: new Date().toISOString(),
      };
      state = {
        ...state,
        invitations: [
          created,
          ...state.invitations.filter(
            (i) => i.email.toLowerCase() !== normalizedEmail,
          ),
        ],
      };
      recordAudit(actor, "staff.invited", "staff_invitation", created.id, {
        email: normalizedEmail,
        role,
      });
      persist();
      return { ok: true, data: structuredClone(created) };
    },

    async revokeInvitation(invitationId: string, actor: ActorContext) {
      if (!canInviteStaff(actor.role, actor.isOwner)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Only clinic administrators can revoke invitations.",
        };
      }
      state = {
        ...state,
        invitations: state.invitations.filter((i) => i.id !== invitationId),
      };
      recordAudit(
        actor,
        "staff.invitation_revoked",
        "staff_invitation",
        invitationId,
      );
      persist();
      return { ok: true, data: { id: invitationId } };
    },
  };
}

export { addMinutesToIso };
