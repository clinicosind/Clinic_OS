import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ActionResult,
  AuditEntry,
  Bill,
  Booking,
  ClinicAutomationRules,
  ClinicPrintDetails,
  ClinicWorkspace,
  ConsultationNote,
  Doctor,
  DoctorStatus,
  FollowUpStatus,
  FollowUpTask,
  Patient,
  PaymentMethod,
  PrescriptionItem,
  Specialty,
  StaffInvitation,
  StaffRole,
  TreatmentCourse,
} from "../types.ts";
import { registrationConsentProblem, type ConsentChoice } from "../domain/consent.ts";
import { billProblem, isUpiId } from "../domain/billing.ts";
import { courseProblem, type CourseInput } from "../domain/courses.ts";
import type { PatientDetails } from "../domain/patients.ts";
import { validateBookingSlot } from "../domain/bookings.ts";
import {
  buildIstIso,
  isValidPhone,
  normalizeIndianPhone,
} from "../domain/ist-time.ts";
import { computeNoteContentHash, validateNoteForSign } from "../domain/notes.ts";
import {
  canApproveBookings,
  canInviteStaff,
  canManageAutomationRules,
  canManageDoctors,
  isStaffRole,
} from "../domain/permissions.ts";
import {
  DEFAULT_AUTOMATION_RULES,
  type ActorContext,
  type ClinicRepository,
  type ClinicSnapshot,
  type CourseChange,
  type CreateBillInput,
  type CreateBookingInput,
  type CreateClinicInput,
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

// Supabase returns at most 1000 rows per request by default. Lists ask for the newest first,
// so a long history can never push out today's work.
const MAX_ROWS = 1000;

function bookingFailure(
  error: { message: string; code?: string } | null,
  code: string,
  fallback: string,
): { ok: false; code: string; error: string } {
  if (error?.code === "23P01" || error?.message.includes("BOOKING_SLOT_CONFLICT")) {
    return {
      ok: false,
      code: "BOOKING_SLOT_CONFLICT",
      error: "Another appointment for this doctor overlaps that time. Pick a different slot.",
    };
  }
  const known = error?.message.match(/^(BOOKING_[A-Z_]+): (.+)$/);
  if (known) return { ok: false, code: known[1], error: known[2] };
  return { ok: false, code, error: error?.message ?? fallback };
}

function patientFailure(
  error: { message: string; code?: string } | null,
  code: string,
  fallback: string,
): { ok: false; code: string; error: string } {
  if (error?.code === "23505") {
    return {
      ok: false,
      code: "DUPLICATE_PATIENT",
      error: "This patient is already registered with this mobile number. Search for the number in Patients.",
    };
  }
  const known = error?.message.match(/^(CONSENT_[A-Z_]+): (.+)$/);
  if (known) return { ok: false, code: known[1], error: known[2] };
  return { ok: false, code, error: error?.message ?? fallback };
}

const consentArgs = (choice: ConsentChoice) => ({
  p_treatment: choice.treatment,
  p_whatsapp: choice.whatsapp,
  p_notice_version: choice.noticeVersion,
  p_notice_language: choice.noticeLanguage,
  p_given_by: choice.givenBy,
  p_guardian_name: choice.guardianName.trim(),
  p_guardian_relation: choice.guardianRelation.trim(),
});

/** No draft was changed: it is signed already, or belongs to someone else. */
const NOTE_LOCKED = {
  ok: false,
  code: "NOTE_LOCKED",
  error: "This note can't be changed. It is already signed, or another person wrote it.",
} as const;

/** Staff see what to do; the technical reason goes to the browser console for whoever is helping them. */
function clinicFailure(
  error: { message: string; code?: string } | null,
): { ok: false; code: string; error: string } {
  console.error("Could not open the clinic:", error?.code ?? "", error?.message ?? "no usable answer");
  if (error?.message.includes("INVITE_EMAIL_UNVERIFIED")) {
    return {
      ok: false,
      code: "INVITE_EMAIL_UNVERIFIED",
      error: "You have an invitation, but we could not confirm your email address, so you can't join yet. Please contact us.",
    };
  }
  return {
    ok: false,
    code: "CLINIC_OPEN_FAILED",
    error: "We could not open your clinic. Check your internet connection and try again. If it keeps happening, sign out, sign in again, or contact us.",
  };
}

function computeInitials(name: string): string {
  return (
    name
      .replace(/^Dr\.?\s+/i, "")
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "DR"
  );
}

function mapDoctorRow(row: Record<string, unknown>, index: number): Doctor {
  const displayName = String(row.display_name ?? "");
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    displayName,
    initials: computeInitials(displayName),
    specialty: row.specialty === "ORTHOPAEDICS" ? "ORTHOPAEDICS" : "DERMATOLOGY",
    shiftLabel: String(row.shift_label ?? "10:00 AM – 2:00 PM"),
    status:
      row.status === "ON_LEAVE"
        ? "ON_LEAVE"
        : row.status === "RUNNING_LATE"
          ? "RUNNING_LATE"
          : "ON_TIME",
    active: Boolean(row.active ?? true),
    accent: ACCENTS[index % ACCENTS.length],
  };
}

function mapPatientRow(row: Record<string, unknown>): Patient {
  const lang = String(row.preferred_language ?? "Hindi");
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    fullName: String(row.full_name ?? ""),
    phoneE164: String(row.phone_e164 ?? ""),
    age: typeof row.age === "number" ? row.age : null,
    sex: String(row.sex ?? "Not specified"),
    preferredLanguage:
      lang === "English" || lang === "Hinglish" ? lang : "Hindi",
    primarySpecialty:
      row.primary_specialty === "ORTHOPAEDICS" ? "ORTHOPAEDICS" : "DERMATOLOGY",
    allergies: String(row.allergies ?? "None reported"),
    whatsappConsent: Boolean(row.whatsapp_consent ?? false),
    consent: (row.consent as Patient["consent"] | undefined) ?? null,
    lastVisitAt: row.last_visit_at ? String(row.last_visit_at) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapBookingRow(row: Record<string, unknown>): Booking {
  const rawState = String(row.state ?? "REVIEW_REQUESTED");
  const state: Booking["state"] =
    rawState === "APPROVED" ||
    rawState === "CONFIRMED" ||
    rawState === "REJECTED" ||
    rawState === "CANCELLED" ||
    rawState === "COMPLETED"
      ? rawState
      : "REVIEW_REQUESTED";
  const lang = String(row.language ?? "Hindi");
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    patientId: row.patient_id ? String(row.patient_id) : null,
    doctorId: row.doctor_id ? String(row.doctor_id) : null,
    patientName: String(row.patient_name_snapshot ?? ""),
    patientPhone: String(row.patient_phone_snapshot ?? ""),
    doctorName: String(row.doctor_name_snapshot ?? ""),
    specialty: row.specialty === "ORTHOPAEDICS" ? "ORTHOPAEDICS" : "DERMATOLOGY",
    startsAt: String(row.starts_at),
    endsAt: String(row.ends_at),
    state,
    source: (String(row.source ?? "STAFF") as Booking["source"]),
    visitType: (String(row.visit_type ?? "New patient") as Booking["visitType"]),
    language: lang === "English" || lang === "Hinglish" ? lang : "Hindi",
    intent: String(row.intent ?? ""),
    confidence: typeof row.confidence === "number" ? row.confidence : 100,
    checkedIn: Boolean(row.checked_in ?? false),
    rejectionReason: row.rejection_reason ? String(row.rejection_reason) : null,
    // The database marks confirmed bookings QUEUED_SANDBOX, but no message is ever sent.
    notificationStatus:
      !row.notification_status || row.notification_status === "QUEUED_SANDBOX"
        ? "NOT_SENT"
        : (String(row.notification_status) as Booking["notificationStatus"]),
    reviewedBy: row.reviewed_by ? String(row.reviewed_by) : null,
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapNoteRow(row: Record<string, unknown>): ConsultationNote {
  const rxRaw = Array.isArray(row.prescription) ? row.prescription : [];
  const prescription: PrescriptionItem[] = rxRaw.map((item, idx) => {
    const rec = (item ?? {}) as Record<string, unknown>;
    return {
      id: String(rec.id ?? `rx-${idx + 1}`),
      medicine: String(rec.medicine ?? ""),
      instruction: String(rec.instruction ?? ""),
      duration: String(rec.duration ?? ""),
    };
  });
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    patientId: row.patient_id ? String(row.patient_id) : null,
    bookingId: row.booking_id ? String(row.booking_id) : null,
    patientName: String(row.patient_name_snapshot ?? ""),
    authorId: String(row.author_id ?? ""),
    authorName: String(row.author_name_snapshot ?? "Doctor"),
    specialty: row.specialty === "ORTHOPAEDICS" ? "ORTHOPAEDICS" : "DERMATOLOGY",
    noteState:
      row.note_state === "APPROVED_LOCKED" || row.note_state === "AMENDED"
        ? row.note_state
        : "DRAFT",
    chiefComplaint: String(row.chief_complaint ?? ""),
    workingDiagnosis: String(row.working_diagnosis ?? ""),
    prescription,
    followUpDate: row.follow_up_date ? String(row.follow_up_date) : null,
    followUpReason: String(row.follow_up_reason ?? ""),
    followUpPriority:
      row.follow_up_priority === "PRIORITY" ? "PRIORITY" : "ROUTINE",
    approvedAt: row.approved_at ? String(row.approved_at) : null,
    signedBy: row.signed_by ? String(row.signed_by) : null,
    contentHash: row.content_hash ? String(row.content_hash) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapFollowUpRow(row: Record<string, unknown>): FollowUpTask {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    patientId: row.patient_id ? String(row.patient_id) : null,
    doctorId: row.doctor_id ? String(row.doctor_id) : null,
    sourceNoteId: row.source_note_id ? String(row.source_note_id) : null,
    patientName: String(row.patient_name_snapshot ?? ""),
    patientPhone: String(row.patient_phone_snapshot ?? ""),
    doctorName: String(row.doctor_name_snapshot ?? ""),
    reason: String(row.reason ?? ""),
    dueAt: String(row.due_at),
    state: (String(row.state ?? "SCHEDULED") as FollowUpStatus),
    priority: row.priority === "PRIORITY" ? "PRIORITY" : "ROUTINE",
    channel:
      row.channel === "SMS" || row.channel === "STAFF_CALL"
        ? row.channel
        : "WHATSAPP",
    outreachNote: row.outreach_note ? String(row.outreach_note) : null,
    lastContactedAt: row.last_contacted_at ? String(row.last_contacted_at) : null,
    completedAt: row.completed_at ? String(row.completed_at) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapCourseRow(row: Record<string, unknown>): TreatmentCourse {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    patientId: String(row.patient_id),
    name: String(row.name),
    totalSessions: Number(row.total_sessions),
    gapDays: Number(row.gap_days),
    startsOn: String(row.starts_on),
    sessionsDone: Number(row.sessions_done),
    lastSessionOn: row.last_session_on ? String(row.last_session_on) : null,
    state: row.state as TreatmentCourse["state"],
    createdAt: String(row.created_at),
  };
}

function mapBillRow(row: Record<string, unknown>): Bill {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    billNo: Number(row.bill_no),
    patientId: row.patient_id ? String(row.patient_id) : null,
    patientName: String(row.patient_name_snapshot),
    bookingId: row.booking_id ? String(row.booking_id) : null,
    items: row.items as Bill["items"],
    discount: Number(row.discount),
    total: Number(row.total),
    state: row.state as Bill["state"],
    paidBy: (row.paid_by as Bill["paidBy"]) ?? null,
    paidAt: row.paid_at ? String(row.paid_at) : null,
    cancelReason: row.cancel_reason ? String(row.cancel_reason) : null,
    createdAt: String(row.created_at),
  };
}

function clinicNameProblem(name: string): { ok: false; code: string; error: string } | null {
  const { length } = name.trim();
  return length >= 2 && length <= 100
    ? null
    : { ok: false, code: "INVALID_CLINIC_NAME", error: "Enter your clinic's name, up to 100 letters." };
}

export function createSupabaseRepository(
  client: SupabaseClient,
  person: {
    fullName: string;
    email: string;
  },
): ClinicRepository {
  let cachedWorkspace: ClinicWorkspace | null = null;
  let cachedDoctors: Doctor[] = [];
  let cachedBookings: Booking[] = [];
  let cachedRules: ClinicAutomationRules = { ...DEFAULT_AUTOMATION_RULES };

  /** The database decides the clinic and the role; an existing membership or invitation always wins. */
  async function enterClinic(newClinic?: CreateClinicInput): Promise<ActionResult<ClinicWorkspace>> {
    const { data, error } = await client.rpc("bootstrap_my_workspace", {
      p_full_name: person.fullName,
      p_email: person.email,
      p_clinic_name: newClinic?.clinicName.trim() ?? null,
      p_requested_role: newClinic ? "ADMINISTRATOR" : "FOLLOWUP_STAFF",
    });
    const row = data as Record<string, unknown> | null;
    if (error || !row?.clinic_id || !isStaffRole(row.role)) return clinicFailure(error);
    const workspace: ClinicWorkspace = {
      clinicId: String(row.clinic_id),
      clinicName: String(row.clinic_name ?? ""),
      timezone: String(row.timezone ?? "Asia/Kolkata"),
      role: row.role,
      isOwner: row.is_owner === true,
      isDoctor: false,
    };
    if (workspace.isOwner) {
      // A clinic has one owner, so this row is this person's own. "*" also works before the
      // is_doctor column exists.
      const own = await client.from("clinic_memberships").select("*")
        .eq("clinic_id", workspace.clinicId).eq("is_owner", true).limit(1);
      if (own.error) return clinicFailure(own.error);
      workspace.isDoctor = (own.data?.[0] as { is_doctor?: boolean } | undefined)?.is_doctor === true;
    }
    cachedWorkspace = workspace;
    return { ok: true, data: workspace };
  }

  async function findClinic(): Promise<ActionResult<ClinicWorkspace>> {
    // Both lists are limited by the database to rows this person may see. Someone in no clinic
    // can only see invitations sent to their own email address.
    const [memberships, invitations] = await Promise.all([
      client.from("clinic_memberships").select("role").limit(1),
      client.from("staff_invitations").select("id").eq("status", "PENDING")
        .gt("expires_at", new Date().toISOString()).limit(1),
    ]);
    const error = memberships.error ?? invitations.error;
    if (error) return clinicFailure(error);
    if (memberships.data?.length || invitations.data?.length) return enterClinic();
    return { ok: false, code: "CLINIC_SETUP_NEEDED", error: "Set up your clinic first." };
  }

  let entering: Promise<ActionResult<ClinicWorkspace>> | null = null;
  async function ensureWorkspace(): Promise<ActionResult<ClinicWorkspace>> {
    if (cachedWorkspace) return { ok: true, data: cachedWorkspace };
    entering ??= findClinic().finally(() => { entering = null; });
    return entering;
  }

  async function writeAudit(
    clinicId: string,
    actor: ActorContext,
    action: string,
    entityType: string,
    entityId: string,
    metadata: Record<string, unknown> = {},
  ) {
    await client.from("audit_log").insert({
      clinic_id: clinicId,
      actor_id: actor.id,
      actor_name: actor.name,
      action,
      entity_type: entityType,
      entity_id: entityId,
      metadata,
    });
  }

  /** Calls a database function that saves a course or a bill, and shows its own words when it refuses. */
  async function saveMoney<T>(name: string, args: Record<string, unknown>, map: (row: Record<string, unknown>) => T): Promise<ActionResult<T>> {
    const wsRes = await ensureWorkspace();
    if (!wsRes.ok) return wsRes;
    const { data, error } = await client.rpc(name, args);
    if (!error && data) return { ok: true, data: map(data as Record<string, unknown>) };
    const known = error?.message.match(/^((?:BILL|COURSE)_[A-Z_]+): (.+)$/);
    if (known) return { ok: false, code: known[1], error: known[2] };
    console.error(name, error?.message);
    return { ok: false, code: "SAVE_FAILED", error: "That was not saved. Please try again." };
  }

  async function markOwner(isDoctor: boolean): Promise<ActionResult<boolean>> {
    const wsRes = await ensureWorkspace();
    if (!wsRes.ok) return wsRes;
    const ws = wsRes.data;
    if (!ws.isOwner) {
      return { ok: false, code: "OWNER_ONLY", error: "Only the clinic's owner can do this, and only for themselves." };
    }
    const { error } = await client.rpc("set_owner_is_doctor", { p_clinic_id: ws.clinicId, p_is_doctor: isDoctor });
    if (error) {
      console.error("set_owner_is_doctor", error.message);
      return { ok: false, code: "OWNER_DOCTOR_FAILED", error: "That was not saved. Please try again." };
    }
    cachedWorkspace = { ...ws, isDoctor };
    return { ok: true, data: isDoctor };
  }

  return {
    async createClinic(input: CreateClinicInput) {
      const badName = clinicNameProblem(input.clinicName);
      if (badName) return badName;
      const made = await enterClinic(input);
      if (!made.ok || !input.isDoctor || !made.data.isOwner) return made;
      // The clinic exists either way. If this fails, the owner can choose it again in Doctors.
      await markOwner(true);
      return ensureWorkspace();
    },

    async renameClinic(name: string, actor: ActorContext) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const ws = wsRes.data;
      if (!canInviteStaff(ws.role, ws.isOwner)) {
        return { ok: false, code: "FORBIDDEN_ROLE", error: "Only administrators can rename the clinic." };
      }
      const badName = clinicNameProblem(name);
      if (badName) return badName;
      const clinicName = name.trim();
      const { error } = await client.from("clinics").update({ name: clinicName }).eq("id", ws.clinicId).select("id").single();
      if (error) {
        console.error("rename clinic", error.message);
        return { ok: false, code: "CLINIC_RENAME_FAILED", error: "The name was not saved. Please try again." };
      }
      cachedWorkspace = { ...ws, clinicName };
      await writeAudit(ws.clinicId, actor, "clinic.renamed", "clinic", ws.clinicId, { from: ws.clinicName, to: clinicName });
      return { ok: true, data: clinicName };
    },

    setOwnerIsDoctor: (isDoctor: boolean) => markOwner(isDoctor),

    async loadAll(): Promise<ActionResult<ClinicSnapshot>> {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const ws = wsRes.data;

      const [
        doctorsRes,
        patientsRes,
        bookingsRes,
        notesRes,
        followUpsRes,
        invitationsRes,
        settingsRes,
        auditRes,
        coursesRes,
        billsRes,
        unpaidRes,
        clinicRes,
      ] = await Promise.all([
        client
          .from("doctors")
          .select("*")
          .eq("clinic_id", ws.clinicId)
          .eq("active", true)
          .order("created_at"),
        client
          .from("patients")
          .select("*")
          .eq("clinic_id", ws.clinicId)
          .order("created_at", { ascending: false })
          .limit(MAX_ROWS),
        client
          .from("bookings")
          .select("*")
          .eq("clinic_id", ws.clinicId)
          .order("starts_at", { ascending: false })
          .limit(MAX_ROWS),
        client
          .from("consultation_notes")
          .select("*")
          .eq("clinic_id", ws.clinicId)
          .order("created_at", { ascending: false })
          .limit(MAX_ROWS),
        client
          .from("follow_up_tasks")
          .select("*")
          .eq("clinic_id", ws.clinicId)
          .order("due_at", { ascending: false })
          .limit(MAX_ROWS),
        client
          .from("staff_invitations")
          .select("*")
          .eq("clinic_id", ws.clinicId)
          .eq("status", "PENDING")
          .order("created_at", { ascending: false }),
        client
          .from("clinic_settings")
          .select("*")
          .eq("clinic_id", ws.clinicId)
          .maybeSingle(),
        ws.role === "ADMINISTRATOR" || ws.isOwner
          ? client
              .from("audit_log")
              .select("*")
              .eq("clinic_id", ws.clinicId)
              .order("occurred_at", { ascending: false })
              .limit(100)
          : Promise.resolve({ data: [], error: null }),
        // ACTIVE sorts first, so running courses are never cut off by finished ones.
        client.from("treatment_courses").select("*").eq("clinic_id", ws.clinicId).order("state").limit(MAX_ROWS),
        client.from("bills").select("*").eq("clinic_id", ws.clinicId).order("bill_no", { ascending: false }).limit(MAX_ROWS),
        client.from("bills").select("*").eq("clinic_id", ws.clinicId).eq("state", "UNPAID").order("bill_no", { ascending: false }).limit(MAX_ROWS),
        client.from("clinics").select("*").eq("id", ws.clinicId).maybeSingle(),
      ]);

      const firstError =
        doctorsRes.error ||
        patientsRes.error ||
        bookingsRes.error ||
        notesRes.error ||
        followUpsRes.error ||
        coursesRes.error ||
        billsRes.error ||
        unpaidRes.error ||
        clinicRes.error;
      if (firstError) {
        return {
          ok: false,
          code: "SUPABASE_LOAD_FAILED",
          error: `Database read failed: ${firstError.message}`,
        };
      }

      const doctors = (doctorsRes.data ?? []).map((row, i) =>
        mapDoctorRow(row as Record<string, unknown>, i),
      );
      const patients = (patientsRes.data ?? []).map((row) =>
        mapPatientRow(row as Record<string, unknown>),
      );
      const bookings = (bookingsRes.data ?? []).map((row) =>
        mapBookingRow(row as Record<string, unknown>),
      ).reverse();
      const notes = (notesRes.data ?? []).map((row) =>
        mapNoteRow(row as Record<string, unknown>),
      );
      const followUps = (followUpsRes.data ?? []).map((row) =>
        mapFollowUpRow(row as Record<string, unknown>),
      ).reverse();
      const invitations: StaffInvitation[] = (invitationsRes.data ?? []).map(
        (raw) => {
          const row = raw as Record<string, unknown>;
          return {
            id: String(row.id),
            clinicId: String(row.clinic_id),
            email: String(row.email),
            role: String(row.role) as StaffRole,
            status: String(row.status) as StaffInvitation["status"],
            createdAt: String(row.created_at),
          };
        },
      );
      const auditLog: AuditEntry[] = (auditRes.data ?? []).map((raw) => {
        const row = raw as Record<string, unknown>;
        return {
          id: String(row.id),
          clinicId: String(row.clinic_id),
          actorId: String(row.actor_id),
          actorName: String(row.actor_name ?? row.actor_id),
          action: String(row.action),
          entityType: String(row.entity_type),
          entityId: String(row.entity_id),
          metadata: (row.metadata as Record<string, unknown>) ?? {},
          occurredAt: String(row.occurred_at),
        };
      });

      const clinicRow = clinicRes.data as Record<string, unknown> | null;
      const settingsRow = settingsRes.data as Record<string, unknown> | null;
      const automationRules: ClinicAutomationRules = settingsRow
        ? {
            autoCreateFollowUpOnSign: Boolean(
              settingsRow.auto_create_followup_on_sign,
            ),
            reminderLeadHours: Number(settingsRow.reminder_lead_hours ?? 24),
            smsFallbackEnabled: Boolean(settingsRow.sms_fallback_enabled),
            overdueEscalationDays: Number(
              settingsRow.overdue_escalation_days ?? 3,
            ),
            defaultSlotMinutes: Number(settingsRow.default_slot_minutes ?? 20),
          }
        : { ...DEFAULT_AUTOMATION_RULES };

      cachedDoctors = doctors;
      cachedBookings = bookings;
      cachedRules = automationRules;

      return {
        ok: true,
        data: {
          workspace: ws,
          doctors,
          patients,
          bookings,
          notes,
          followUps,
          invitations,
          auditLog,
          automationRules,
          courses: (coursesRes.data ?? []).map((row) => mapCourseRow(row as Record<string, unknown>)),
          bills: [...new Map([...(billsRes.data ?? []), ...(unpaidRes.data ?? [])]
            .map((row) => mapBillRow(row as Record<string, unknown>)).map((bill) => [bill.id, bill])).values()],
          printDetails: {
            address: String(clinicRow?.address ?? ""),
            phone: String(clinicRow?.phone ?? ""),
            upiId: String(clinicRow?.upi_id ?? ""),
          },
        },
      };
    },

    async createBooking(input: CreateBookingInput) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const { data, error } = await client.rpc("create_booking_checked", {
        p_clinic_id: wsRes.data.clinicId,
        p_patient_id: input.patientId,
        p_doctor_id: input.doctorId,
        p_patient_name: input.patientName.trim(),
        p_patient_phone: normalizeIndianPhone(input.patientPhone),
        p_doctor_name: input.doctorName,
        p_specialty: input.specialty,
        p_starts_at: input.startsAt,
        p_ends_at: input.endsAt,
        p_state: input.state,
        p_source: input.source,
        p_visit_type: input.visitType,
        p_language: input.language,
        p_intent: input.intent.trim(),
        p_confidence: input.confidence ?? 100,
        p_idempotency_key: input.idempotencyKey ?? null,
      });
      if (error || !data) {
        return bookingFailure(error, "BOOKING_CREATE_FAILED", "Failed to create booking.");
      }
      const created = mapBookingRow(data as Record<string, unknown>);
      cachedBookings = [...cachedBookings, created];
      return { ok: true, data: created };
    },

    async approveBooking(bookingId: string, actor: ActorContext) {
      if (!canApproveBookings(actor.role)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Your role cannot approve clinic bookings.",
        };
      }
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const existing = cachedBookings.find((b) => b.id === bookingId);
      if (existing) {
        const doctor =
          cachedDoctors.find((d) => d.id === existing.doctorId) ?? null;
        const check = validateBookingSlot({
          doctor,
          startsAt: existing.startsAt,
          endsAt: existing.endsAt,
          existingBookings: cachedBookings,
          ignoreBookingId: bookingId,
        });
        if (!check.ok) return { ok: false, code: check.code, error: check.error };
      }
      const now = new Date().toISOString();
      const { data, error } = await client
        .from("bookings")
        .update({
          state: "CONFIRMED",
          rejection_reason: null,
          reviewed_by: actor.id,
          reviewed_at: now,
          notification_status: "NOT_SENT",
          updated_at: now,
        })
        .eq("id", bookingId)
        .select("*")
        .single();
      if (error || !data) {
        return bookingFailure(error, "BOOKING_APPROVE_FAILED", "Failed to approve booking.");
      }
      await writeAudit(wsRes.data.clinicId, actor, "booking.approved", "booking", bookingId);
      return { ok: true, data: mapBookingRow(data as Record<string, unknown>) };
    },

    async rejectBooking(bookingId: string, reason: string, actor: ActorContext) {
      if (!canApproveBookings(actor.role)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Your role cannot reject bookings.",
        };
      }
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const now = new Date().toISOString();
      const { data, error } = await client
        .from("bookings")
        .update({
          state: "REJECTED",
          rejection_reason: reason.trim() || "Rejected by clinic staff",
          reviewed_by: actor.id,
          reviewed_at: now,
          updated_at: now,
        })
        .eq("id", bookingId)
        .select("*")
        .single();
      if (error || !data) {
        return bookingFailure(error, "BOOKING_REJECT_FAILED", "Failed to reject booking.");
      }
      await writeAudit(wsRes.data.clinicId, actor, "booking.rejected", "booking", bookingId, {
        reason,
      });
      return { ok: true, data: mapBookingRow(data as Record<string, unknown>) };
    },

    async returnBookingToReview(bookingId: string, actor: ActorContext) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const { data, error } = await client
        .from("bookings")
        .update({
          state: "REVIEW_REQUESTED",
          rejection_reason: null,
          reviewed_by: null,
          reviewed_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", bookingId)
        .select("*")
        .single();
      if (error || !data) {
        return bookingFailure(error, "BOOKING_UPDATE_FAILED", "Failed to return booking to review.");
      }
      await writeAudit(
        wsRes.data.clinicId,
        actor,
        "booking.returned_to_review",
        "booking",
        bookingId,
      );
      return { ok: true, data: mapBookingRow(data as Record<string, unknown>) };
    },

    async rescheduleBooking(
      bookingId: string,
      next: { doctorId: string; startsAt: string; endsAt: string; approve?: boolean },
      actor: ActorContext,
    ) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const doctor = cachedDoctors.find((d) => d.id === next.doctorId) ?? null;
      const check = validateBookingSlot({
        doctor,
        startsAt: next.startsAt,
        endsAt: next.endsAt,
        existingBookings: cachedBookings,
        ignoreBookingId: bookingId,
      });
      if (!check.ok) return { ok: false, code: check.code, error: check.error };
      const now = new Date().toISOString();
      const patch: Record<string, unknown> = {
        doctor_id: next.doctorId,
        starts_at: next.startsAt,
        ends_at: next.endsAt,
        updated_at: now,
      };
      if (doctor) {
        patch.doctor_name_snapshot = doctor.displayName;
        patch.specialty = doctor.specialty;
      }
      if (next.approve) {
        patch.state = "CONFIRMED";
        patch.reviewed_by = actor.id;
        patch.reviewed_at = now;
        patch.notification_status = "NOT_SENT";
      }
      const { data, error } = await client
        .from("bookings")
        .update(patch)
        .eq("id", bookingId)
        .select("*")
        .single();
      if (error || !data) {
        return bookingFailure(error, "BOOKING_RESCHEDULE_FAILED", "Failed to reschedule booking.");
      }
      await writeAudit(
        wsRes.data.clinicId,
        actor,
        "booking.rescheduled",
        "booking",
        bookingId,
        next,
      );
      return { ok: true, data: mapBookingRow(data as Record<string, unknown>) };
    },

    async updateBookingStatus(
      bookingId: string,
      state: "CONFIRMED" | "COMPLETED" | "CANCELLED",
      actor: ActorContext,
    ) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const { data, error } = await client
        .from("bookings")
        .update({ state, updated_at: new Date().toISOString() })
        .eq("id", bookingId)
        .select("*")
        .single();
      if (error || !data) {
        return bookingFailure(error, "BOOKING_STATUS_FAILED", "Failed to update booking status.");
      }
      await writeAudit(
        wsRes.data.clinicId,
        actor,
        `booking.${state.toLowerCase()}`,
        "booking",
        bookingId,
      );
      return { ok: true, data: mapBookingRow(data as Record<string, unknown>) };
    },

    async linkBookingPatient(bookingId: string, patientId: string, actor: ActorContext) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const { data: patient } = await client.from("patients").select("id")
        .eq("id", patientId).eq("clinic_id", wsRes.data.clinicId).maybeSingle();
      if (!patient) return { ok: false, code: "NOT_FOUND", error: "Patient not found." };
      const { data, error } = await client.from("bookings")
        .update({ patient_id: patientId, updated_at: new Date().toISOString() })
        .eq("id", bookingId).eq("clinic_id", wsRes.data.clinicId).select("*").single();
      if (error || !data) return bookingFailure(error, "BOOKING_LINK_FAILED", "Could not add the patient to this visit.");
      await writeAudit(wsRes.data.clinicId, actor, "booking.patient_linked", "booking", bookingId);
      return { ok: true, data: mapBookingRow(data as Record<string, unknown>) };
    },

    async toggleBookingCheckIn(
      bookingId: string,
      checkedIn: boolean,
      actor: ActorContext,
    ) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const { data, error } = await client
        .from("bookings")
        .update({ checked_in: checkedIn, updated_at: new Date().toISOString() })
        .eq("id", bookingId)
        .select("*")
        .single();
      if (error || !data) {
        return {
          ok: false,
          code: "CHECKIN_FAILED",
          error: error?.message ?? "Failed to update check-in status.",
        };
      }
      await writeAudit(
        wsRes.data.clinicId,
        actor,
        checkedIn ? "booking.checked_in" : "booking.check_in_reverted",
        "booking",
        bookingId,
      );
      return { ok: true, data: mapBookingRow(data as Record<string, unknown>) };
    },

    async registerPatient(input: RegisterPatientInput) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const normalized = normalizeIndianPhone(input.phoneE164);
      if (!isValidPhone(normalized)) {
        return {
          ok: false,
          code: "INVALID_PHONE",
          error: "Enter a valid 10-digit Indian mobile number or E.164 number.",
        };
      }
      const problem = registrationConsentProblem(input.consent, input.age);
      if (problem) return { ok: false, ...problem };
      // One step in the database, so a record never exists without the agreement to keep it.
      const { data, error } = await client.rpc("register_patient", {
        p_clinic_id: wsRes.data.clinicId,
        p_full_name: input.fullName.trim(),
        p_phone_e164: normalized,
        p_age: input.age,
        p_sex: input.sex,
        p_preferred_language: input.preferredLanguage,
        p_primary_specialty: input.primarySpecialty,
        p_allergies: input.allergies.trim(),
        ...consentArgs(input.consent),
      });
      if (error || !data) {
        return patientFailure(error, "PATIENT_CREATE_FAILED", "Failed to save patient record.");
      }
      return { ok: true, data: mapPatientRow(data as Record<string, unknown>) };
    },

    async startCourse(input: CourseInput) {
      const problem = courseProblem(input);
      if (problem) return { ok: false, code: "COURSE_INVALID", error: problem };
      return saveMoney("start_course", {
        p_patient_id: input.patientId, p_name: input.name.trim(), p_total_sessions: input.totalSessions,
        p_gap_days: input.gapDays, p_starts_on: input.startsOn,
      }, mapCourseRow);
    },

    async changeCourse(courseId: string, change: CourseChange) {
      return saveMoney("change_course", { p_course_id: courseId, p_change: change }, mapCourseRow);
    },

    async createBill(input: CreateBillInput) {
      const problem = billProblem(input.items, input.discount);
      if (problem) return { ok: false, code: "BILL_INVALID", error: problem };
      return saveMoney("create_bill", {
        p_patient_id: input.patientId, p_booking_id: input.bookingId, p_items: input.items, p_discount: input.discount,
      }, mapBillRow);
    },

    async markBillPaid(billId: string, paidBy: PaymentMethod) {
      return saveMoney("mark_bill_paid", { p_bill_id: billId, p_paid_by: paidBy }, mapBillRow);
    },

    async cancelBill(billId: string, reason: string) {
      return saveMoney("cancel_bill", { p_bill_id: billId, p_reason: reason }, mapBillRow);
    },

    async savePrintDetails(details: ClinicPrintDetails) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const ws = wsRes.data;
      if (!canInviteStaff(ws.role, ws.isOwner)) {
        return { ok: false, code: "FORBIDDEN_ROLE", error: "Only administrators can change these details." };
      }
      const clean = { address: details.address.trim(), phone: details.phone.trim(), upiId: details.upiId.trim() };
      if (clean.upiId && !isUpiId(clean.upiId)) {
        return { ok: false, code: "INVALID_UPI", error: "Enter a UPI ID like clinicname@bank, or leave it empty." };
      }
      const { error } = await client.from("clinics")
        .update({ address: clean.address, phone: clean.phone, upi_id: clean.upiId }).eq("id", ws.clinicId).select("id").single();
      if (error) {
        console.error("save print details", error.message);
        return { ok: false, code: "SAVE_FAILED", error: "That was not saved. Please try again." };
      }
      return { ok: true, data: clean };
    },

    async recordConsent(patientId: string, choice: ConsentChoice) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const { data, error } = await client.rpc("record_patient_consent", {
        p_patient_id: patientId,
        ...consentArgs(choice),
      });
      if (error || !data) {
        return patientFailure(error, "CONSENT_SAVE_FAILED", "The patient's answer was not saved. Please try again.");
      }
      return { ok: true, data: mapPatientRow(data as Record<string, unknown>) };
    },

    async updatePatient(
      patientId: string,
      patch: Partial<PatientDetails>,
      actor: ActorContext,
    ) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (patch.fullName !== undefined) dbPatch.full_name = patch.fullName.trim();
      if (patch.phoneE164 !== undefined) {
        const normalized = normalizeIndianPhone(patch.phoneE164);
        if (!isValidPhone(normalized)) {
          return { ok: false, code: "INVALID_PHONE", error: "Invalid phone number." };
        }
        dbPatch.phone_e164 = normalized;
      }
      if (patch.age !== undefined) dbPatch.age = patch.age;
      if (patch.sex !== undefined) dbPatch.sex = patch.sex;
      if (patch.preferredLanguage !== undefined) {
        dbPatch.preferred_language = patch.preferredLanguage;
      }
      if (patch.primarySpecialty !== undefined) {
        dbPatch.primary_specialty = patch.primarySpecialty;
      }
      if (patch.allergies !== undefined) {
        dbPatch.allergies = patch.allergies.trim() || "None reported";
      }
      const { data, error } = await client
        .from("patients")
        .update(dbPatch)
        .eq("id", patientId)
        .select("*")
        .single();
      if (error || !data) {
        return patientFailure(error, "PATIENT_UPDATE_FAILED", "Failed to update patient.");
      }
      await writeAudit(wsRes.data.clinicId, actor, "patient.updated", "patient", patientId);
      return { ok: true, data: mapPatientRow(data as Record<string, unknown>) };
    },

    async saveNoteDraft(input: SaveNoteInput, actor: ActorContext) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const now = new Date().toISOString();
      if (input.noteId) {
        const { data, error } = await client
          .from("consultation_notes")
          .update({
            patient_id: input.patientId,
            booking_id: input.bookingId,
            patient_name_snapshot: input.patientName.trim(),
            specialty: input.specialty,
            chief_complaint: input.chiefComplaint.trim(),
            working_diagnosis: input.workingDiagnosis.trim(),
            prescription: input.prescription,
            follow_up_date: input.followUpDate || null,
            follow_up_reason: input.followUpReason.trim(),
            follow_up_priority: input.followUpPriority,
            updated_at: now,
          })
          .eq("id", input.noteId)
          .eq("note_state", "DRAFT")
          .select("*")
          .single();
        if (error?.code === "PGRST116") return NOTE_LOCKED;
        if (error || !data) {
          return {
            ok: false,
            code: "NOTE_DRAFT_UPDATE_FAILED",
            error: error?.message ?? "Failed to update consultation draft.",
          };
        }
        return { ok: true, data: mapNoteRow(data as Record<string, unknown>) };
      }

      const { data, error } = await client
        .from("consultation_notes")
        .insert({
          clinic_id: wsRes.data.clinicId,
          patient_id: input.patientId,
          booking_id: input.bookingId,
          patient_name_snapshot: input.patientName.trim(),
          author_id: actor.id,
          author_name_snapshot: actor.name,
          specialty: input.specialty,
          note_state: "DRAFT",
          chief_complaint: input.chiefComplaint.trim(),
          working_diagnosis: input.workingDiagnosis.trim(),
          prescription: input.prescription,
          follow_up_date: input.followUpDate || null,
          follow_up_reason: input.followUpReason.trim(),
          follow_up_priority: input.followUpPriority,
        })
        .select("*")
        .single();
      if (error || !data) {
        return {
          ok: false,
          code: "NOTE_DRAFT_CREATE_FAILED",
          error: error?.message ?? "Failed to save consultation draft.",
        };
      }
      return { ok: true, data: mapNoteRow(data as Record<string, unknown>) };
    },

    async approveAndLockNote(input: SaveNoteInput, actor: ActorContext) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const validation = validateNoteForSign({
        role: wsRes.data.role,
        isOwner: wsRes.data.isOwner,
        isDoctor: wsRes.data.isDoctor,
        patientName: input.patientName,
        chiefComplaint: input.chiefComplaint,
        workingDiagnosis: input.workingDiagnosis,
      });
      if (!validation.ok) {
        return { ok: false, code: validation.code, error: validation.error };
      }

      const now = new Date().toISOString();
      const contentHash = await computeNoteContentHash({
        patientName: input.patientName,
        chiefComplaint: input.chiefComplaint,
        workingDiagnosis: input.workingDiagnosis,
        prescription: input.prescription,
        followUpDate: input.followUpDate,
      });

      const payload = {
        patient_id: input.patientId,
        booking_id: input.bookingId,
        patient_name_snapshot: input.patientName.trim(),
        specialty: input.specialty,
        note_state: "APPROVED_LOCKED",
        chief_complaint: input.chiefComplaint.trim(),
        working_diagnosis: input.workingDiagnosis.trim(),
        prescription: input.prescription,
        follow_up_date: input.followUpDate || null,
        follow_up_reason: input.followUpReason.trim(),
        follow_up_priority: input.followUpPriority,
        signed_by: actor.id,
        approved_at: now,
        content_hash: contentHash,
        updated_at: now,
      };

      const { data, error } = input.noteId
        ? await client
            .from("consultation_notes")
            .update(payload)
            .eq("id", input.noteId)
            .eq("note_state", "DRAFT")
            .select("*")
            .single()
        : await client
            .from("consultation_notes")
            .insert({
              clinic_id: wsRes.data.clinicId,
              author_id: actor.id,
              author_name_snapshot: actor.name,
              ...payload,
            })
            .select("*")
            .single();

      if (error?.code === "PGRST116") return NOTE_LOCKED;
      if (error || !data) {
        return {
          ok: false,
          code: "NOTE_SIGN_FAILED",
          error: error?.message ?? "Failed to sign and lock consultation note.",
        };
      }

      const note = mapNoteRow(data as Record<string, unknown>);
      if (input.bookingId) {
        await client
          .from("bookings")
          .update({ state: "COMPLETED", updated_at: now })
          .eq("id", input.bookingId);
      }
      let patient: { phone_e164?: string; whatsapp_consent?: boolean } | null = null;
      if (input.patientId) {
        ({ data: patient } = await client
          .from("patients")
          .update({ last_visit_at: now, updated_at: now })
          .eq("id", input.patientId)
          .select("phone_e164, whatsapp_consent")
          .maybeSingle());
      }

      let createdFollowUp: FollowUpTask | null = null;
      let followUpError: string | undefined;
      if (input.followUpDate && cachedRules.autoCreateFollowUpOnSign) {
        const { data: fuData, error: fuError } = await client
          .from("follow_up_tasks")
          .insert({
            clinic_id: wsRes.data.clinicId,
            patient_id: input.patientId,
            source_note_id: note.id,
            patient_name_snapshot: note.patientName,
            patient_phone_snapshot: patient?.phone_e164 ?? "",
            doctor_name_snapshot: actor.name,
            reason:
              note.followUpReason || `Follow-up: ${note.workingDiagnosis}`,
            due_at: buildIstIso(input.followUpDate, "10:00"),
            state: "SCHEDULED",
            priority: note.followUpPriority,
            channel: patient?.whatsapp_consent ? "WHATSAPP" : "SMS",
            deduplication_key: `note:${note.id}`,
            created_by: actor.id,
          })
          .select("*")
          .maybeSingle();
        if (fuData) createdFollowUp = mapFollowUpRow(fuData as Record<string, unknown>);
        else followUpError = fuError?.message ?? "Follow-up was not saved.";
      }

      await writeAudit(
        wsRes.data.clinicId,
        actor,
        "note.approved_locked",
        "consultation_note",
        note.id,
        { contentHash: contentHash.slice(0, 12) },
      );

      return { ok: true, data: { note, createdFollowUp, followUpError } };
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
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const { data, error } = await client
        .from("follow_up_tasks")
        .insert({
          clinic_id: wsRes.data.clinicId,
          patient_id: input.patientId,
          doctor_id: input.doctorId,
          source_note_id: input.sourceNoteId ?? null,
          patient_name_snapshot: input.patientName.trim(),
          patient_phone_snapshot: input.patientPhone,
          doctor_name_snapshot: input.doctorName,
          reason: cleanedReason,
          due_at: input.dueAt,
          state: "SCHEDULED",
          priority: input.priority,
          channel: input.channel,
          created_by: actor.id,
        })
        .select("*")
        .single();
      if (error || !data) {
        return {
          ok: false,
          code: "FOLLOWUP_CREATE_FAILED",
          error: error?.message ?? "Failed to create follow-up task.",
        };
      }
      const created = mapFollowUpRow(data as Record<string, unknown>);
      await writeAudit(wsRes.data.clinicId, actor, "followup.created", "follow_up_task", created.id);
      return { ok: true, data: created };
    },

    async updateFollowUpStatus(
      taskId: string,
      state: FollowUpStatus,
      actor: ActorContext,
      outreachNote?: string,
    ) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const now = new Date().toISOString();
      const patch: Record<string, unknown> = { state, updated_at: now };
      if (outreachNote !== undefined) patch.outreach_note = outreachNote;
      if (state === "CONTACTED") patch.last_contacted_at = now;
      if (state === "COMPLETED" || state === "BOOKED") patch.completed_at = now;
      const { data, error } = await client
        .from("follow_up_tasks")
        .update(patch)
        .eq("id", taskId)
        .select("*")
        .single();
      if (error || !data) {
        return {
          ok: false,
          code: "FOLLOWUP_UPDATE_FAILED",
          error: error?.message ?? "Failed to update follow-up task.",
        };
      }
      await writeAudit(
        wsRes.data.clinicId,
        actor,
        `followup.${state.toLowerCase()}`,
        "follow_up_task",
        taskId,
      );
      return { ok: true, data: mapFollowUpRow(data as Record<string, unknown>) };
    },

    async snoozeFollowUp(taskId: string, newDueAt: string, actor: ActorContext) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      const { data, error } = await client
        .from("follow_up_tasks")
        .update({
          due_at: newDueAt,
          state: "SNOOZED",
          updated_at: new Date().toISOString(),
        })
        .eq("id", taskId)
        .select("*")
        .single();
      if (error || !data) {
        return {
          ok: false,
          code: "FOLLOWUP_SNOOZE_FAILED",
          error: error?.message ?? "Failed to snooze follow-up task.",
        };
      }
      await writeAudit(wsRes.data.clinicId, actor, "followup.snoozed", "follow_up_task", taskId);
      return { ok: true, data: mapFollowUpRow(data as Record<string, unknown>) };
    },

    async updateAutomationRules(
      rules: ClinicAutomationRules,
      actor: ActorContext,
    ) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      if (!canManageAutomationRules(wsRes.data.role, wsRes.data.isOwner)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Only clinic administrators can edit automation rules.",
        };
      }
      const { error } = await client.from("clinic_settings").upsert({
        clinic_id: wsRes.data.clinicId,
        auto_create_followup_on_sign: rules.autoCreateFollowUpOnSign,
        reminder_lead_hours: rules.reminderLeadHours,
        sms_fallback_enabled: rules.smsFallbackEnabled,
        overdue_escalation_days: rules.overdueEscalationDays,
        default_slot_minutes: rules.defaultSlotMinutes,
        updated_by: actor.id,
        updated_at: new Date().toISOString(),
      });
      if (error) {
        return {
          ok: false,
          code: "SETTINGS_UPDATE_FAILED",
          error: error.message,
        };
      }
      cachedRules = { ...rules };
      await writeAudit(
        wsRes.data.clinicId,
        actor,
        "clinic.automation_rules_updated",
        "clinic_settings",
        wsRes.data.clinicId,
        rules,
      );
      return { ok: true, data: { ...rules } };
    },

    async addDoctor(
      input: { displayName: string; specialty: Specialty; shiftLabel: string },
      actor: ActorContext,
    ) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      if (!canManageDoctors(wsRes.data.role, wsRes.data.isOwner)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Your role cannot add doctors.",
        };
      }
      const displayName = input.displayName.trim().startsWith("Dr ")
        ? input.displayName.trim()
        : `Dr ${input.displayName.trim()}`;
      const { data, error } = await client
        .from("doctors")
        .insert({
          clinic_id: wsRes.data.clinicId,
          display_name: displayName,
          specialty: input.specialty,
          shift_label: input.shiftLabel.trim() || "10:00 AM – 2:00 PM",
          status: "ON_TIME",
          created_by: actor.id,
        })
        .select("*")
        .single();
      if (error || !data) {
        return {
          ok: false,
          code: "DOCTOR_CREATE_FAILED",
          error: error?.message ?? "Failed to add doctor.",
        };
      }
      const created = mapDoctorRow(
        data as Record<string, unknown>,
        cachedDoctors.length,
      );
      cachedDoctors = [...cachedDoctors, created];
      await writeAudit(wsRes.data.clinicId, actor, "doctor.added", "doctor", created.id);
      return { ok: true, data: created };
    },

    async updateDoctor(
      doctorId: string,
      patch: { displayName?: string; specialty?: Specialty; shiftLabel?: string },
      actor: ActorContext,
    ) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      if (!canManageDoctors(wsRes.data.role, wsRes.data.isOwner)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Your role cannot edit doctors.",
        };
      }
      const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (patch.displayName?.trim()) {
        dbPatch.display_name = patch.displayName.trim().startsWith("Dr ")
          ? patch.displayName.trim()
          : `Dr ${patch.displayName.trim()}`;
      }
      if (patch.specialty) dbPatch.specialty = patch.specialty;
      if (patch.shiftLabel?.trim()) dbPatch.shift_label = patch.shiftLabel.trim();
      const { data, error } = await client
        .from("doctors")
        .update(dbPatch)
        .eq("id", doctorId)
        .select("*")
        .single();
      if (error || !data) {
        return {
          ok: false,
          code: "DOCTOR_UPDATE_FAILED",
          error: error?.message ?? "Failed to update doctor.",
        };
      }
      await writeAudit(wsRes.data.clinicId, actor, "doctor.updated", "doctor", doctorId);
      return { ok: true, data: mapDoctorRow(data as Record<string, unknown>, 0) };
    },

    async updateDoctorStatus(
      doctorId: string,
      status: DoctorStatus,
      actor: ActorContext,
    ) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      if (!canManageDoctors(wsRes.data.role, wsRes.data.isOwner)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Your role cannot update doctor statuses.",
        };
      }
      const { data, error } = await client
        .from("doctors")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", doctorId)
        .select("*")
        .single();
      if (error || !data) {
        return {
          ok: false,
          code: "DOCTOR_STATUS_FAILED",
          error: error?.message ?? "Failed to update doctor status.",
        };
      }
      await writeAudit(
        wsRes.data.clinicId,
        actor,
        "doctor.status_changed",
        "doctor",
        doctorId,
        { status },
      );
      return { ok: true, data: mapDoctorRow(data as Record<string, unknown>, 0) };
    },

    async archiveDoctor(doctorId: string, actor: ActorContext) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      if (!canManageDoctors(wsRes.data.role, wsRes.data.isOwner)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Your role cannot remove doctors.",
        };
      }
      // Ask the database: someone else may have booked this doctor since the screen loaded.
      const upcoming = await client.from("bookings").select("state")
        .eq("doctor_id", doctorId).gt("ends_at", new Date().toISOString());
      if (upcoming.error) {
        return { ok: false, code: "DOCTOR_ARCHIVE_FAILED", error: upcoming.error.message };
      }
      const activeFuture = (upcoming.data ?? []).filter(
        (b) => b.state === "CONFIRMED" || b.state === "APPROVED" || b.state === "REVIEW_REQUESTED",
      );
      if (activeFuture.length > 0) {
        return {
          ok: false,
          code: "DOCTOR_HAS_ACTIVE_BOOKINGS",
          error: `Reassign or cancel ${activeFuture.length} upcoming appointment(s) before removing this doctor.`,
        };
      }
      const { error } = await client
        .from("doctors")
        .update({ active: false, updated_at: new Date().toISOString() })
        .eq("id", doctorId);
      if (error) {
        return {
          ok: false,
          code: "DOCTOR_ARCHIVE_FAILED",
          error: error.message,
        };
      }
      await writeAudit(wsRes.data.clinicId, actor, "doctor.archived", "doctor", doctorId);
      return { ok: true, data: { id: doctorId } };
    },

    async inviteStaff(email: string, role: StaffRole) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      if (!canInviteStaff(wsRes.data.role, wsRes.data.isOwner)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Only clinic administrators can invite staff.",
        };
      }
      const { data, error } = await client.rpc("invite_staff_member", {
        p_email: email,
        p_role: role,
      });
      if (error || !data) {
        return {
          ok: false,
          code: "INVITE_FAILED",
          error: error?.message ?? "Failed to send staff invitation.",
        };
      }
      const row = data as Record<string, unknown>;
      return {
        ok: true,
        data: {
          id: String(row.id),
          clinicId: String(row.clinic_id),
          email: String(row.email),
          role: String(row.role) as StaffRole,
          status: String(row.status) as StaffInvitation["status"],
          createdAt: String(row.created_at),
        },
      };
    },

    async revokeInvitation(invitationId: string) {
      const wsRes = await ensureWorkspace();
      if (!wsRes.ok) return wsRes;
      if (!canInviteStaff(wsRes.data.role, wsRes.data.isOwner)) {
        return {
          ok: false,
          code: "FORBIDDEN_ROLE",
          error: "Only clinic administrators can revoke invitations.",
        };
      }
      const { error } = await client.rpc("revoke_staff_invitation", {
        p_invitation_id: invitationId,
      });
      if (error) {
        return {
          ok: false,
          code: "REVOKE_FAILED",
          error: error.message,
        };
      }
      return { ok: true, data: { id: invitationId } };
    },
  };
}
