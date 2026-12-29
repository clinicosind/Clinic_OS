import type { StaffRole } from "../types.ts";

export const ALL_STAFF_ROLES: readonly StaffRole[] = [
  "ADMINISTRATOR",
  "DOCTOR",
  "RECEPTIONIST",
  "FOLLOWUP_STAFF",
] as const;

// Owning the clinic gives administrator rights in the database whatever the role, so the screens match.

/** The Doctor role, or the clinic's owner once they have marked themselves as a doctor. */
export function canSignClinicalNote(who: { role: StaffRole; isOwner?: boolean; isDoctor?: boolean }): boolean {
  return who.role === "DOCTOR" || (who.isOwner === true && who.isDoctor === true);
}

export function canDraftClinicalNote(role: StaffRole): boolean {
  return role === "DOCTOR" || role === "ADMINISTRATOR";
}

export function canManageMemberships(role: StaffRole, isOwner = false): boolean {
  return isOwner || role === "ADMINISTRATOR";
}

export function canInviteStaff(role: StaffRole, isOwner = false): boolean {
  return isOwner || role === "ADMINISTRATOR";
}

export function canApproveBookings(role: StaffRole): boolean {
  return role === "ADMINISTRATOR" || role === "RECEPTIONIST" || role === "DOCTOR";
}

/** Follow-up staff call patients; they don't see bills. */
export function canBill(role: StaffRole, isOwner = false): boolean {
  return isOwner || role !== "FOLLOWUP_STAFF";
}

export function canCancelBills(role: StaffRole, isOwner = false): boolean {
  return isOwner || role === "ADMINISTRATOR";
}

export function canManageDoctors(role: StaffRole, isOwner = false): boolean {
  return isOwner || role === "ADMINISTRATOR" || role === "RECEPTIONIST";
}

export function canManageFollowUps(role: StaffRole): boolean {
  return (
    role === "ADMINISTRATOR" ||
    role === "RECEPTIONIST" ||
    role === "DOCTOR" ||
    role === "FOLLOWUP_STAFF"
  );
}

export function canManageAutomationRules(role: StaffRole, isOwner = false): boolean {
  return isOwner || role === "ADMINISTRATOR";
}

export function canViewAuditLog(role: StaffRole, isOwner = false): boolean {
  return isOwner || role === "ADMINISTRATOR";
}

export function isStaffRole(value: unknown): value is StaffRole {
  return ALL_STAFF_ROLES.includes(value as StaffRole);
}

export function formatRoleLabel(role: StaffRole, isOwner = false, isDoctor = false): string {
  if (isOwner && isDoctor) return "Doctor and owner";
  if (isOwner && role !== "ADMINISTRATOR") return `${formatRoleLabel(role)} and owner`;
  switch (role) {
    case "ADMINISTRATOR":
      return "Administrator";
    case "DOCTOR":
      return "Doctor";
    case "RECEPTIONIST":
      return "Receptionist";
    case "FOLLOWUP_STAFF":
      return "Follow-up staff";
  }
}
