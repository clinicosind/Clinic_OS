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

/** How long a booking is, so moving it keeps its length. */
export function bookingMinutes(booking: Pick<Booking, "startsAt" | "endsAt">): number {
  return Math.round((Date.parse(booking.endsAt) - Date.parse(booking.startsAt)) / 60_000);
}

/** The day to show: a day that has passed, as after leaving the app open overnight, becomes today. */
export function currentDay(chosen: string, now: Date = new Date()): string {
  const today = getIstDateKey(now);
  return chosen < today ? today : chosen;
}
