"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "@/src/components/AuthGate";
import { HeartbeatLine } from "@/src/components/AuthScreen";
import { ClinicNotOpened, ClinicSetup } from "@/src/components/ClinicSetup";
import { createClerkSupabaseClient } from "@/src/lib/supabase";
import type {
  ActionResult,
  AuditEntry,
  Bill,
  Booking,
  BookingState,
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
  Specialty,
  StaffInvitation,
  StaffRole,
  TreatmentCourse,
} from "@saarthi/core/types";
import type { ConsentChoice } from "@saarthi/core/domain/consent";
import type { CourseInput } from "@saarthi/core/domain/courses";
import type { PatientDetails } from "@saarthi/core/domain/patients";
import {
  type ActorContext,
  type ClinicRepository,
  type ClinicSnapshot,
  type CourseChange,
  type CreateBillInput,
  type CreateBookingInput,
  type CreateFollowUpInput,
  type RegisterPatientInput,
  type SaveNoteInput,
  type SignedNoteResult,
} from "@saarthi/core/store/clinic-repository";
import { createSupabaseRepository } from "@saarthi/core/store/supabase-repository";

type ClinicStoreContextValue = {
  loading: boolean;
  loadError: string | null;
  workspace: ClinicWorkspace;
  actor: ActorContext;
  doctors: Doctor[];
  patients: Patient[];
  bookings: Booking[];
  notes: ConsultationNote[];
  followUps: FollowUpTask[];
  invitations: StaffInvitation[];
  auditLog: AuditEntry[];
  automationRules: ClinicAutomationRules;
  courses: TreatmentCourse[];
  bills: Bill[];
  printDetails: ClinicPrintDetails;
  refresh: () => Promise<void>;

  createBooking: (input: CreateBookingInput) => Promise<ActionResult<Booking>>;
  approveBooking: (bookingId: string) => Promise<ActionResult<Booking>>;
  rejectBooking: (bookingId: string, reason: string) => Promise<ActionResult<Booking>>;
  returnBookingToReview: (bookingId: string) => Promise<ActionResult<Booking>>;
  rescheduleBooking: (
    bookingId: string,
    next: { doctorId: string; startsAt: string; endsAt: string; approve?: boolean },
  ) => Promise<ActionResult<Booking>>;
  updateBookingStatus: (
    bookingId: string,
    state: Extract<BookingState, "CONFIRMED" | "COMPLETED" | "CANCELLED">,
  ) => Promise<ActionResult<Booking>>;
  linkBookingPatient: (bookingId: string, patientId: string) => Promise<ActionResult<Booking>>;
  toggleBookingCheckIn: (
    bookingId: string,
    checkedIn: boolean,
  ) => Promise<ActionResult<Booking>>;

  registerPatient: (input: RegisterPatientInput) => Promise<ActionResult<Patient>>;
  updatePatient: (
    patientId: string,
    patch: Partial<PatientDetails>,
  ) => Promise<ActionResult<Patient>>;
  recordConsent: (patientId: string, choice: ConsentChoice) => Promise<ActionResult<Patient>>;

  saveNoteDraft: (input: SaveNoteInput) => Promise<ActionResult<ConsultationNote>>;
  approveAndLockNote: (
    input: SaveNoteInput,
  ) => Promise<ActionResult<SignedNoteResult>>;

  createFollowUp: (input: CreateFollowUpInput) => Promise<ActionResult<FollowUpTask>>;
  updateFollowUpStatus: (
    taskId: string,
    state: FollowUpStatus,
    outreachNote?: string,
  ) => Promise<ActionResult<FollowUpTask>>;
  snoozeFollowUp: (
    taskId: string,
    newDueAt: string,
  ) => Promise<ActionResult<FollowUpTask>>;
  startCourse: (input: CourseInput) => Promise<ActionResult<TreatmentCourse>>;
  changeCourse: (courseId: string, change: CourseChange) => Promise<ActionResult<TreatmentCourse>>;
  createBill: (input: CreateBillInput) => Promise<ActionResult<Bill>>;
  markBillPaid: (billId: string, paidBy: PaymentMethod) => Promise<ActionResult<Bill>>;
  cancelBill: (billId: string, reason: string) => Promise<ActionResult<Bill>>;
  savePrintDetails: (details: ClinicPrintDetails) => Promise<ActionResult<ClinicPrintDetails>>;
  renameClinic: (name: string) => Promise<ActionResult<string>>;
  setOwnerIsDoctor: (isDoctor: boolean) => Promise<ActionResult<boolean>>;
  updateAutomationRules: (
    rules: ClinicAutomationRules,
  ) => Promise<ActionResult<ClinicAutomationRules>>;

  addDoctor: (input: {
    displayName: string;
    specialty: Specialty;
    shiftLabel: string;
  }) => Promise<ActionResult<Doctor>>;
  updateDoctor: (
    doctorId: string,
    patch: { displayName?: string; specialty?: Specialty; shiftLabel?: string },
  ) => Promise<ActionResult<Doctor>>;
  updateDoctorStatus: (
    doctorId: string,
    status: DoctorStatus,
  ) => Promise<ActionResult<Doctor>>;
  archiveDoctor: (doctorId: string) => Promise<ActionResult<{ id: string }>>;

  inviteStaff: (
    email: string,
    role: StaffRole,
  ) => Promise<ActionResult<StaffInvitation>>;
  revokeInvitation: (invitationId: string) => Promise<ActionResult<{ id: string }>>;
};

const ClinicStoreContext = createContext<ClinicStoreContextValue | null>(null);

export function useClinicStore(): ClinicStoreContextValue {
  const ctx = useContext(ClinicStoreContext);
  if (!ctx) throw new Error("useClinicStore must be used inside ClinicStoreProvider");
  return ctx;
}

/** Opens the clinic, or shows the step before it. No screen appears until the database has said who this person is. */
export function ClinicStoreProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, getSupabaseToken } = useAuth();
  const [snapshot, setSnapshot] = useState<ClinicSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState<{ code?: string; error: string } | null>(null);

  const repo = useMemo(() => {
    const client = createClerkSupabaseClient(getSupabaseToken);
    return client && createSupabaseRepository(client, { fullName: user.fullName, email: user.email });
  }, [getSupabaseToken, user.email, user.fullName]);

  const load = useCallback(
    async (isCurrent: () => boolean = () => true) => {
      const result = repo ? await repo.loadAll() : { ok: false as const, error: "Login isn't set up yet." };
      if (!isCurrent()) return;
      if (result.ok) setSnapshot(result.data);
      setProblem(result.ok ? null : result);
      setLoading(false);
    },
    [repo],
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    await load();
  }, [load]);

  useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set only after the database answers
    void load(() => active);
    return () => {
      active = false;
    };
  }, [load]);

  if (snapshot && repo) {
    return (
      <OpenClinic snapshot={snapshot} repo={repo} loading={loading} loadError={problem?.error ?? null}
        refresh={refresh} onSnapshot={setSnapshot}>
        {children}
      </OpenClinic>
    );
  }
  if (loading) {
    return (
      <main className="auth-loading" role="status">
        <HeartbeatLine />
        <strong>Opening your clinic…</strong>
      </main>
    );
  }
  if (problem?.code === "CLINIC_SETUP_NEEDED" && repo) {
    return (
      <ClinicSetup
        onCheckAgain={refresh}
        onCreate={async (input) => {
          const made = await repo.createClinic(input);
          if (made.ok) await load();
          return made;
        }}
      />
    );
  }
  return <ClinicNotOpened error={problem?.error ?? ""} onRetry={refresh} />;
}

function OpenClinic({ snapshot, repo, loading, loadError, refresh, onSnapshot, children }: {
  snapshot: ClinicSnapshot;
  repo: ClinicRepository;
  loading: boolean;
  loadError: string | null;
  refresh: () => Promise<void>;
  onSnapshot: (next: ClinicSnapshot) => void;
  children: React.ReactNode;
}) {
  const { user } = useAuth();

  const actor = useMemo<ActorContext>(
    () => ({
      id: user.id,
      name: user.fullName,
      role: snapshot.workspace.role,
      isOwner: snapshot.workspace.isOwner,
      isDoctor: snapshot.workspace.isDoctor,
    }),
    [snapshot.workspace.isDoctor, snapshot.workspace.isOwner, snapshot.workspace.role, user.fullName, user.id],
  );

  const runAndSync = useCallback(
    async <T,>(action: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> => {
      const res = await action();
      if (res.ok) {
        const reloaded = await repo.loadAll();
        if (reloaded.ok) onSnapshot(reloaded.data);
      }
      return res;
    },
    [onSnapshot, repo],
  );

  const value = useMemo<ClinicStoreContextValue>(
    () => ({
      loading,
      loadError,
      workspace: snapshot.workspace,
      actor,
      doctors: snapshot.doctors,
      patients: snapshot.patients,
      bookings: snapshot.bookings,
      notes: snapshot.notes,
      followUps: snapshot.followUps,
      invitations: snapshot.invitations,
      auditLog: snapshot.auditLog,
      automationRules: snapshot.automationRules,
      courses: snapshot.courses,
      bills: snapshot.bills,
      printDetails: snapshot.printDetails,
      refresh,

      createBooking: (input) => runAndSync(() => repo.createBooking(input, actor)),
      approveBooking: (id) => runAndSync(() => repo.approveBooking(id, actor)),
      rejectBooking: (id, reason) =>
        runAndSync(() => repo.rejectBooking(id, reason, actor)),
      returnBookingToReview: (id) =>
        runAndSync(() => repo.returnBookingToReview(id, actor)),
      rescheduleBooking: (id, next) =>
        runAndSync(() => repo.rescheduleBooking(id, next, actor)),
      updateBookingStatus: (id, nextState) =>
        runAndSync(() => repo.updateBookingStatus(id, nextState, actor)),
      linkBookingPatient: (id, patientId) => runAndSync(() => repo.linkBookingPatient(id, patientId, actor)),
      toggleBookingCheckIn: (id, checkedIn) =>
        runAndSync(() => repo.toggleBookingCheckIn(id, checkedIn, actor)),

      registerPatient: (input) =>
        runAndSync(() => repo.registerPatient(input, actor)),
      updatePatient: (id, patch) =>
        runAndSync(() => repo.updatePatient(id, patch, actor)),
      recordConsent: (id, choice) => runAndSync(() => repo.recordConsent(id, choice, actor)),

      saveNoteDraft: (input) => runAndSync(() => repo.saveNoteDraft(input, actor)),
      approveAndLockNote: (input) =>
        runAndSync(() => repo.approveAndLockNote(input, actor)),

      createFollowUp: (input) =>
        runAndSync(() => repo.createFollowUp(input, actor)),
      updateFollowUpStatus: (id, state, note) =>
        runAndSync(() => repo.updateFollowUpStatus(id, state, actor, note)),
      snoozeFollowUp: (id, newDueAt) =>
        runAndSync(() => repo.snoozeFollowUp(id, newDueAt, actor)),
      startCourse: (input) => runAndSync(() => repo.startCourse(input, actor)),
      changeCourse: (id, change) => runAndSync(() => repo.changeCourse(id, change, actor)),
      createBill: (input) => runAndSync(() => repo.createBill(input, actor)),
      markBillPaid: (id, paidBy) => runAndSync(() => repo.markBillPaid(id, paidBy, actor)),
      cancelBill: (id, reason) => runAndSync(() => repo.cancelBill(id, reason, actor)),
      savePrintDetails: (details) => runAndSync(() => repo.savePrintDetails(details, actor)),
      renameClinic: (name) => runAndSync(() => repo.renameClinic(name, actor)),
      setOwnerIsDoctor: (isDoctor) => runAndSync(() => repo.setOwnerIsDoctor(isDoctor, actor)),
      updateAutomationRules: (rules) =>
        runAndSync(() => repo.updateAutomationRules(rules, actor)),

      addDoctor: (input) => runAndSync(() => repo.addDoctor(input, actor)),
      updateDoctor: (id, patch) =>
        runAndSync(() => repo.updateDoctor(id, patch, actor)),
      updateDoctorStatus: (id, status) =>
        runAndSync(() => repo.updateDoctorStatus(id, status, actor)),
      archiveDoctor: (id) => runAndSync(() => repo.archiveDoctor(id, actor)),

      inviteStaff: (email, role) =>
        runAndSync(() => repo.inviteStaff(email, role, actor)),
      revokeInvitation: (id) =>
        runAndSync(() => repo.revokeInvitation(id, actor)),
    }),
    [actor, loadError, loading, refresh, repo, runAndSync, snapshot],
  );

  return (
    <ClinicStoreContext.Provider value={value}>
      {children}
    </ClinicStoreContext.Provider>
  );
}
