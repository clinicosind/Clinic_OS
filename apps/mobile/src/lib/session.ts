import { ALL_STAFF_ROLES } from "@saarthi/core/domain/permissions";
import type { StaffRole } from "@saarthi/core/types";

export type AppUser = {
  id: string;
  fullName: string;
  email: string;
  requestedRole: StaffRole;
  clinicName: string;
};

export const SANDBOX_NAMES: Record<StaffRole, string> = {
  ADMINISTRATOR: "Akashdeep (Admin)",
  DOCTOR: "Dr Dharmesh Shah",
  RECEPTIONIST: "Anand (Front desk)",
  FOLLOWUP_STAFF: "Dhanpal (Follow-ups)",
};

export function makeSandboxUser(input: {
  role: StaffRole;
  fullName: string;
  clinicName: string;
}): AppUser {
  const role = input.role.toLowerCase();
  return {
    id: `sandbox_${role}`,
    fullName: input.fullName.trim() || SANDBOX_NAMES[input.role],
    email: `${role}@sandbox.saarthi.local`,
    requestedRole: input.role,
    clinicName: input.clinicName.trim() || "Saarthi Clinic",
  };
}

/** Anything unreadable means signed out, never a guessed role. */
export function parseSandboxUser(raw: string | null): AppUser | null {
  try {
    const saved = JSON.parse(raw ?? "null") as Partial<AppUser> | null;
    if (!saved?.id || !saved.fullName || !saved.requestedRole) return null;
    if (!ALL_STAFF_ROLES.includes(saved.requestedRole)) return null;
    return {
      id: String(saved.id),
      fullName: String(saved.fullName),
      email: String(saved.email ?? ""),
      requestedRole: saved.requestedRole,
      clinicName: String(saved.clinicName ?? "Saarthi Clinic"),
    };
  } catch {
    return null;
  }
}
