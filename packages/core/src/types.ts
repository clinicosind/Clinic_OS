export type StaffRole =
  | "ADMINISTRATOR"
  | "RECEPTIONIST"
  | "DOCTOR"
  | "FOLLOWUP_STAFF";

/** The clinic's own words, such as "ENT". Show it with specialtyLabel(). */
export type Specialty = string;

export type DoctorStatus = "ON_TIME" | "RUNNING_LATE" | "ON_LEAVE";

export type BookingState =
  | "REVIEW_REQUESTED"
  | "APPROVED"
  | "CONFIRMED"
  | "REJECTED"
  | "CANCELLED"
  | "COMPLETED";

export type BookingSource = "VOICE_AI" | "STAFF" | "WEB" | "WHATSAPP" | "WALK_IN";

export type VisitType =
  | "New patient"
  | "Follow-up"
  | "Procedure review"
  | "Walk-in"
  | "AI draft";

export type NoteState = "DRAFT" | "APPROVED_LOCKED" | "AMENDED";

export type FollowUpStatus =
  | "SCHEDULED"
  | "DUE"
  | "CONTACTED"
  | "BOOKED"
  | "COMPLETED"
  | "SNOOZED"
  | "DECLINED"
  | "UNREACHABLE"
  | "CANCELLED";

export type FollowUpPriority = "ROUTINE" | "PRIORITY";

export type FollowUpChannel = "WHATSAPP" | "SMS" | "STAFF_CALL";

export type Doctor = {
  id: string;
  clinicId: string;
  displayName: string;
  initials: string;
  specialty: Specialty;
  shiftLabel: string;
  status: DoctorStatus;
  active: boolean;
  accent: "mint" | "blue" | "amber" | "violet" | "rose";
};

/** The database also keeps every earlier answer, in `patient_consents`. */
export type RecordConsent = {
  granted: boolean;
  noticeVersion: string;
  givenBy: "PATIENT" | "GUARDIAN";
  guardianName: string;
  guardianRelation: string;
  recordedByName: string;
  recordedAt: string;
};

export type Patient = {
  id: string;
  clinicId: string;
  fullName: string;
  phoneE164: string;
  age: number | null;
  sex: string;
  preferredLanguage: "Hindi" | "English" | "Hinglish";
  allergies: string;
  whatsappConsent: boolean;
  /** The latest answer about keeping this record. Null for patients saved before it was asked. */
  consent: RecordConsent | null;
  lastVisitAt: string | null;
  createdAt: string;
};

export type Booking = {
  id: string;
  clinicId: string;
  patientId: string | null;
  doctorId: string | null;
  patientName: string;
  patientPhone: string;
  doctorName: string;
  specialty: Specialty;
  startsAt: string; // ISO-8601 UTC timestamp
  endsAt: string; // ISO-8601 UTC timestamp
  state: BookingState;
  source: BookingSource;
  visitType: VisitType;
  language: "Hindi" | "English" | "Hinglish";
  intent: string;
  confidence: number;
  checkedIn: boolean;
  rejectionReason: string | null;
  notificationStatus:
    | "NOT_SENT"
    | "SENT_WHATSAPP"
    | "SENT_SMS"
    | "FAILED";
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export type PrescriptionItem = {
  id: string;
  medicine: string;
  instruction: string;
  duration: string;
};

export type ConsultationNote = {
  id: string;
  clinicId: string;
  patientId: string | null;
  bookingId: string | null;
  patientName: string;
  authorId: string;
  authorName: string;
  specialty: Specialty;
  noteState: NoteState;
  chiefComplaint: string;
  workingDiagnosis: string;
  prescription: PrescriptionItem[];
  followUpDate: string | null; // YYYY-MM-DD
  followUpReason: string;
  followUpPriority: FollowUpPriority;
  approvedAt: string | null;
  signedBy: string | null;
  contentHash: string | null;
  createdAt: string;
  updatedAt: string;
};

export type FollowUpTask = {
  id: string;
  clinicId: string;
  patientId: string | null;
  doctorId: string | null;
  sourceNoteId: string | null;
  patientName: string;
  patientPhone: string;
  doctorName: string;
  reason: string;
  dueAt: string; // ISO-8601 timestamp
  state: FollowUpStatus;
  priority: FollowUpPriority;
  channel: FollowUpChannel;
  outreachNote: string | null;
  lastContactedAt: string | null;
  completedAt: string | null;
  createdAt: string;
};

export type TreatmentCourse = {
  id: string;
  clinicId: string;
  patientId: string;
  name: string;
  totalSessions: number;
  gapDays: number;
  startsOn: string; // YYYY-MM-DD
  sessionsDone: number;
  lastSessionOn: string | null; // YYYY-MM-DD
  state: "ACTIVE" | "FINISHED" | "STOPPED";
  createdAt: string;
};

/** Amounts are whole rupees. */
export type BillItem = { label: string; amount: number };

export type PaymentMethod = "CASH" | "UPI" | "CARD";

export type Bill = {
  id: string;
  clinicId: string;
  billNo: number;
  patientId: string | null;
  patientName: string;
  bookingId: string | null;
  items: BillItem[];
  discount: number;
  total: number;
  state: "UNPAID" | "PAID" | "NO_CHARGE" | "CANCELLED";
  paidBy: PaymentMethod | null;
  paidAt: string | null;
  cancelReason: string | null;
  createdAt: string;
};

/** Printed on bills and prescriptions. */
export type ClinicPrintDetails = { address: string; phone: string; upiId: string };

export type ClinicAutomationRules = {
  autoCreateFollowUpOnSign: boolean;
  reminderLeadHours: number;
  smsFallbackEnabled: boolean;
  overdueEscalationDays: number;
  defaultSlotMinutes: number;
};

export type StaffInvitation = {
  id: string;
  clinicId: string;
  email: string;
  role: StaffRole;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  createdAt: string;
};

export type AuditEntry = {
  id: string;
  clinicId: string;
  actorId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
  occurredAt: string;
};

export type ClinicWorkspace = {
  clinicId: string;
  clinicName: string;
  timezone: string;
  role: StaffRole;
  isOwner: boolean;
  /** The owner has marked themselves as a doctor. Staff doctors have the Doctor role instead. */
  isDoctor: boolean;
};

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: string };

export type AppView =
  | "My day"
  | "Billing"
  | "Command centre"
  | "Approvals"
  | "Clinic calendar"
  | "Consultations"
  | "Patients"
  | "Follow-ups"
  | "Doctors";
