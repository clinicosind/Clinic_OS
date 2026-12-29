import { addDaysToIstDate, addMinutesToIso, buildIstIso, getIstDateKey } from "@saarthi/core/domain/ist-time";
import { buildEmptySandboxSnapshot } from "@saarthi/core/store/sandbox-repository";
import type { ClinicSnapshot } from "@saarthi/core/store/clinic-repository";
import type { Booking, Doctor, FollowUpTask, Patient, StaffRole } from "@saarthi/core/types";

/** Example clinic for the phone's Preview Sandbox. Every person here is made up. */
export function buildMobileDemo(
  clinicName = "Saarthi Clinic",
  role: StaffRole = "ADMINISTRATOR",
): ClinicSnapshot {
  const empty = buildEmptySandboxSnapshot(clinicName, role);
  const { clinicId } = empty.workspace;
  const now = new Date().toISOString();
  const day = (offset: number) => addDaysToIstDate(getIstDateKey(), offset);

  const doctor = (
    id: string, name: string, initials: string, specialty: Doctor["specialty"],
    shiftLabel: string, status: Doctor["status"], accent: Doctor["accent"],
  ): Doctor => ({
    id, clinicId, displayName: name, initials, specialty, shiftLabel, status, active: true, accent,
  });
  const doctors = [
    doctor("doc-dharmesh", "Dr Dharmesh Shah", "DS", "DERMATOLOGY", "10:00 AM – 2:00 PM", "ON_TIME", "mint"),
    doctor("doc-harish", "Dr Harish Reddy", "HR", "ORTHOPAEDICS", "4:00 PM – 8:00 PM", "RUNNING_LATE", "blue"),
    doctor("doc-ganesh", "Dr Ganesh Iyer", "GI", "ORTHOPAEDICS", "11:00 AM – 3:00 PM", "ON_LEAVE", "violet"),
  ];

  const patient = (
    id: string, fullName: string, phoneE164: string, age: number,
    primarySpecialty: Patient["primarySpecialty"], allergies: string,
  ): Patient => ({
    id, clinicId, fullName, phoneE164, age, sex: "Male", preferredLanguage: "English",
    primarySpecialty, allergies, whatsappConsent: true, consent: null, lastVisitAt: null, createdAt: now,
  });
  const patients = [
    patient("pt-suresh", "Suresh Patil", "+919800000101", 34, "ORTHOPAEDICS", "Penicillin"),
    patient("pt-rakesh", "Rakesh Verma", "+919800000102", 42, "DERMATOLOGY", "None reported"),
    patient("pt-mahesh", "Mahesh Yadav", "+919800000103", 28, "DERMATOLOGY", "Hydroquinone"),
  ];

  const booking = (
    id: string, who: Patient, doc: Doctor, dateKey: string, time: string,
    state: Booking["state"], intent: string,
  ): Booking => {
    const startsAt = buildIstIso(dateKey, time);
    const waiting = state === "REVIEW_REQUESTED";
    return {
      id, clinicId, patientId: who.id, doctorId: doc.id, patientName: who.fullName,
      patientPhone: who.phoneE164, doctorName: doc.displayName, specialty: doc.specialty,
      startsAt, endsAt: addMinutesToIso(startsAt, 20), state, source: waiting ? "WEB" : "STAFF",
      visitType: "New patient", language: who.preferredLanguage, intent, confidence: 100,
      checkedIn: false, rejectionReason: null,
      notificationStatus: "NOT_SENT", reviewedBy: waiting ? null : "sandbox_seed",
      reviewedAt: waiting ? null : now, createdAt: now,
    };
  };
  const [dharmesh, harish] = doctors;
  const [suresh, rakesh, mahesh] = patients;

  const followUp = (
    id: string, who: Patient, doc: Doctor, dateKey: string,
    reason: string, priority: FollowUpTask["priority"],
  ): FollowUpTask => ({
    id, clinicId, patientId: who.id, doctorId: doc.id, sourceNoteId: null,
    patientName: who.fullName, patientPhone: who.phoneE164, doctorName: doc.displayName, reason,
    dueAt: buildIstIso(dateKey, "10:00"), state: "SCHEDULED", priority, channel: "STAFF_CALL",
    outreachNote: null, lastContactedAt: null, completedAt: null, createdAt: now,
  });

  return {
    ...empty,
    doctors,
    patients,
    bookings: [
      booking("bk-1", rakesh, dharmesh, day(0), "10:00", "CONFIRMED", "Acne scar review"),
      booking("bk-2", suresh, harish, day(0), "16:20", "CONFIRMED", "Knee pain after football"),
      booking("bk-3", mahesh, dharmesh, day(0), "17:40", "REVIEW_REQUESTED", "Itchy rash on forearms"),
      booking("bk-4", suresh, harish, day(1), "17:00", "REVIEW_REQUESTED", "Review of knee scan"),
      booking("bk-5", rakesh, dharmesh, day(1), "11:20", "CONFIRMED", "Follow-up for acne medicine"),
    ],
    followUps: [
      followUp("fu-1", suresh, harish, day(-2), "Check knee swelling has gone down", "PRIORITY"),
      followUp("fu-2", rakesh, dharmesh, day(0), "Ask how the new cream is working", "ROUTINE"),
      followUp("fu-3", mahesh, dharmesh, day(2), "Check rash after stopping soap", "ROUTINE"),
    ],
  };
}
