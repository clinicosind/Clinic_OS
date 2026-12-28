export type FirstStep = "doctor" | "patient" | "booking";

/** What a new clinic should do next, or null once it has a booking. */
export function nextFirstStep(clinic: {
  doctors: readonly unknown[];
  patients: readonly unknown[];
  bookings: readonly unknown[];
}): FirstStep | null {
  if (clinic.bookings.length > 0) return null;
  if (clinic.doctors.length === 0) return "doctor";
  return clinic.patients.length === 0 ? "patient" : "booking";
}
