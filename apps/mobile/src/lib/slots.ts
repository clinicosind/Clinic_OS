import { findNextAvailableSlots, type SuggestedSlot } from "@saarthi/core/domain/bookings";
import { formatIst24Hour, getIstDateKey } from "@saarthi/core/domain/ist-time";
import type { Booking, Doctor } from "@saarthi/core/types";

/** Free times a person can still be booked into: on today's date, only times that haven't passed. */
export function bookableSlots(
  input: {
    doctor: Doctor;
    dateKey: string;
    durationMinutes: number;
    existingBookings: readonly Booking[];
    ignoreBookingId?: string;
  },
  now: Date = new Date(),
): SuggestedSlot[] {
  if (input.dateKey < getIstDateKey(now)) return [];
  return findNextAvailableSlots({ ...input, count: 100 }).filter(
    (slot) => input.dateKey > getIstDateKey(now) || slot.hhmm > formatIst24Hour(now.toISOString()),
  );
}
