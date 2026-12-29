import type {
  ActionResult,
  AuditEntry,
  Bill,
  BillItem,
  Booking,
  BookingSource,
  BookingState,
  ClinicAutomationRules,
  ClinicPrintDetails,
  ClinicWorkspace,
  ConsultationNote,
  Doctor,
  DoctorStatus,
  FollowUpChannel,
  FollowUpPriority,
  FollowUpStatus,
  FollowUpTask,
  Patient,
  PaymentMethod,
  PrescriptionItem,
  Specialty,
  StaffInvitation,
  StaffRole,
  TreatmentCourse,
  VisitType,
} from "../types.ts";
import type { ConsentChoice } from "../domain/consent.ts";
import type { CourseInput } from "../domain/courses.ts";
import type { PatientDetails } from "../domain/patients.ts";

export type ActorContext = {
  id: string;
  name: string;
  role: StaffRole;
  isOwner?: boolean;
  isDoctor?: boolean;
};

/** The owner says whether they are a doctor, because only doctors can sign notes. */
export type CreateClinicInput = {
  clinicName: string;
  isDoctor: boolean;
};

export type ClinicSnapshot = {
  workspace: ClinicWorkspace;
  doctors: Doctor[];
  patients: Patient[];
  bookings: Booking[];
  notes: ConsultationNote[];
  followUps: FollowUpTask[];
  invitations: StaffInvitation[];
  auditLog: AuditEntry[];
  automationRules: ClinicAutomationRules;
  courses: TreatmentCourse[];
  /** Empty for staff who don't handle money. */
  bills: Bill[];
  printDetails: ClinicPrintDetails;
};

export type CreateBillInput = {
  patientId: string;
  bookingId: string | null;
  items: BillItem[];
  discount: number;
};

/** DONE records today's session, UNDO removes the last one, STOP ends the course early. */
export type CourseChange = "DONE" | "UNDO" | "STOP";

export type CreateBookingInput = {
  patientId: string | null;
  doctorId: string | null;
  patientName: string;
  patientPhone: string;
  doctorName: string;
  specialty: Specialty;
  startsAt: string;
  endsAt: string;
  state: Extract<BookingState, "REVIEW_REQUESTED" | "CONFIRMED">;
  source: BookingSource;
  visitType: VisitType;
  language: "Hindi" | "English" | "Hinglish";
  intent: string;
  confidence?: number;
  idempotencyKey?: string;
};

export type RegisterPatientInput = PatientDetails & { consent: ConsentChoice };

export type SaveNoteInput = {
  noteId?: string;
  patientId: string | null;
  bookingId: string | null;
  patientName: string;
  specialty: Specialty;
  chiefComplaint: string;
  workingDiagnosis: string;
  prescription: PrescriptionItem[];
  followUpDate: string | null;
  followUpReason: string;
  followUpPriority: FollowUpPriority;
};

export type SignedNoteResult = {
  note: ConsultationNote;
  createdFollowUp: FollowUpTask | null;
  /** Set when the note was signed but its follow-up could not be saved. */
  followUpError?: string;
};

export type CreateFollowUpInput = {
  patientId: string | null;
  doctorId: string | null;
  sourceNoteId?: string | null;
  patientName: string;
  patientPhone: string;
  doctorName: string;
  reason: string;
  dueAt: string;
  priority: FollowUpPriority;
  channel: FollowUpChannel;
};

export const DEFAULT_AUTOMATION_RULES: ClinicAutomationRules = {
  autoCreateFollowUpOnSign: true,
  reminderLeadHours: 24,
  smsFallbackEnabled: true,
  overdueEscalationDays: 3,
  defaultSlotMinutes: 20,
};

export interface ClinicRepository {
  /** Fails with code CLINIC_SETUP_NEEDED for someone who has no clinic and no invitation. */
  loadAll(): Promise<ActionResult<ClinicSnapshot>>;
  createClinic(input: CreateClinicInput): Promise<ActionResult<ClinicWorkspace>>;

  createBooking(
    input: CreateBookingInput,
    actor: ActorContext,
  ): Promise<ActionResult<Booking>>;
  approveBooking(
    bookingId: string,
    actor: ActorContext,
  ): Promise<ActionResult<Booking>>;
  rejectBooking(
    bookingId: string,
    reason: string,
    actor: ActorContext,
  ): Promise<ActionResult<Booking>>;
  returnBookingToReview(
    bookingId: string,
    actor: ActorContext,
  ): Promise<ActionResult<Booking>>;
  rescheduleBooking(
    bookingId: string,
    next: { doctorId: string; startsAt: string; endsAt: string; approve?: boolean },
    actor: ActorContext,
  ): Promise<ActionResult<Booking>>;
  updateBookingStatus(
    bookingId: string,
    state: Extract<BookingState, "CONFIRMED" | "COMPLETED" | "CANCELLED">,
    actor: ActorContext,
  ): Promise<ActionResult<Booking>>;
  /** Ties a walk-in's booking to their record, so the visit can be billed. */
  linkBookingPatient(bookingId: string, patientId: string, actor: ActorContext): Promise<ActionResult<Booking>>;
  toggleBookingCheckIn(
    bookingId: string,
    checkedIn: boolean,
    actor: ActorContext,
  ): Promise<ActionResult<Booking>>;

  registerPatient(
    input: RegisterPatientInput,
    actor: ActorContext,
  ): Promise<ActionResult<Patient>>;
  updatePatient(
    patientId: string,
    patch: Partial<PatientDetails>,
    actor: ActorContext,
  ): Promise<ActionResult<Patient>>;
  /** Saves the patient's answers now, including a withdrawal. Earlier answers are kept. */
  recordConsent(
    patientId: string,
    choice: ConsentChoice,
    actor: ActorContext,
  ): Promise<ActionResult<Patient>>;

  saveNoteDraft(
    input: SaveNoteInput,
    actor: ActorContext,
  ): Promise<ActionResult<ConsultationNote>>;
  approveAndLockNote(
    input: SaveNoteInput,
    actor: ActorContext,
  ): Promise<ActionResult<SignedNoteResult>>;

  createFollowUp(
    input: CreateFollowUpInput,
    actor: ActorContext,
  ): Promise<ActionResult<FollowUpTask>>;
  updateFollowUpStatus(
    taskId: string,
    state: FollowUpStatus,
    actor: ActorContext,
    outreachNote?: string,
  ): Promise<ActionResult<FollowUpTask>>;
  snoozeFollowUp(
    taskId: string,
    newDueAt: string,
    actor: ActorContext,
  ): Promise<ActionResult<FollowUpTask>>;
  startCourse(input: CourseInput, actor: ActorContext): Promise<ActionResult<TreatmentCourse>>;
  changeCourse(courseId: string, change: CourseChange, actor: ActorContext): Promise<ActionResult<TreatmentCourse>>;

  /** A bill of zero is saved as "no charge". */
  createBill(input: CreateBillInput, actor: ActorContext): Promise<ActionResult<Bill>>;
  markBillPaid(billId: string, paidBy: PaymentMethod, actor: ActorContext): Promise<ActionResult<Bill>>;
  cancelBill(billId: string, reason: string, actor: ActorContext): Promise<ActionResult<Bill>>;
  savePrintDetails(details: ClinicPrintDetails, actor: ActorContext): Promise<ActionResult<ClinicPrintDetails>>;

  renameClinic(name: string, actor: ActorContext): Promise<ActionResult<string>>;
  /** Only the owner can do this, and only for themselves. */
  setOwnerIsDoctor(isDoctor: boolean, actor: ActorContext): Promise<ActionResult<boolean>>;

  updateAutomationRules(
    rules: ClinicAutomationRules,
    actor: ActorContext,
  ): Promise<ActionResult<ClinicAutomationRules>>;

  addDoctor(
    input: { displayName: string; specialty: Specialty; shiftLabel: string },
    actor: ActorContext,
  ): Promise<ActionResult<Doctor>>;
  updateDoctor(
    doctorId: string,
    patch: { displayName?: string; specialty?: Specialty; shiftLabel?: string },
    actor: ActorContext,
  ): Promise<ActionResult<Doctor>>;
  updateDoctorStatus(
    doctorId: string,
    status: DoctorStatus,
    actor: ActorContext,
  ): Promise<ActionResult<Doctor>>;
  archiveDoctor(
    doctorId: string,
    actor: ActorContext,
  ): Promise<ActionResult<{ id: string }>>;

  inviteStaff(
    email: string,
    role: StaffRole,
    actor: ActorContext,
  ): Promise<ActionResult<StaffInvitation>>;
  revokeInvitation(
    invitationId: string,
    actor: ActorContext,
  ): Promise<ActionResult<{ id: string }>>;
}
