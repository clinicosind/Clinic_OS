import type { Booking, Doctor } from "../types.ts";
import { findNextAvailableSlots, type MinuteRange } from "./bookings.ts";
import { addDaysToIstDate, getIstDateKey, getIstMinutesSinceMidnight } from "./ist-time.ts";

const RANGE = /(\d{1,2})(?::(\d{2}))?\s*([ap]m)?\s*(?:-|–|—|to)\s*(\d{1,2})(?::(\d{2}))?\s*([ap]m)?/gi;

function toMinutes(hour: string, minute: string | undefined, half: string | undefined): number | null {
  const h = Number(hour);
  const m = Number(minute ?? 0);
  if (m > 59 || h > (half ? 12 : 24)) return null;
  const pm = half?.toLowerCase() === "pm";
  return (half ? (h % 12) + (pm ? 12 : 0) : h) * 60 + m;
}

/** Reads shift text such as "10:00 AM – 2:00 PM, 5 PM – 8 PM". Empty when it isn't clear. */
export function parseShift(label: string): MinuteRange[] {
  const ranges: MinuteRange[] = [];
  for (const [, h1, m1, half1, h2, m2, half2] of label.matchAll(RANGE)) {
    const to = toMinutes(h2, m2, half2);
    if (to === null) return [];
    // "10-2 pm" means from 10 am: use the nearest start before the end.
    const starts = (half1 ? [half1] : half2 ? [half2, "am"] : [undefined]).map((half) => toMinutes(h1, m1, half));
    const from = starts.find((start) => start !== null && start < to);
    if (from === undefined || from === null) return [];
    ranges.push({ from, to });
  }
  return ranges;
}

/** Something to check before booking. It never blocks: clinics do see people outside a shift. */
export function bookingTimeWarning(input: { doctor: Doctor; startsAt: string; endsAt: string; now?: Date }): string | null {
  if (new Date(input.startsAt) < (input.now ?? new Date())) return "This time has already passed.";
  const shift = parseShift(input.doctor.shiftLabel);
  const from = getIstMinutesSinceMidnight(input.startsAt);
  const to = from + (new Date(input.endsAt).getTime() - new Date(input.startsAt).getTime()) / 60_000;
  if (!shift.length || shift.some((range) => from >= range.from && to <= range.to)) return null;
  return `This is outside ${input.doctor.displayName}'s shift (${input.doctor.shiftLabel}).`;
}

/** The first free time from now on, up to two weeks ahead. */
export function nextFreeSlot(input: {
  doctor: Doctor;
  durationMinutes: number;
  existingBookings: readonly Booking[];
  now?: Date;
}): { dateKey: string; hhmm: string } | null {
  const now = input.now ?? new Date();
  const ranges = parseShift(input.doctor.shiftLabel);
  for (let day = 0; day < 14; day++) {
    const dateKey = addDaysToIstDate(getIstDateKey(now), day);
    const [slot] = findNextAvailableSlots({ ...input, dateKey, ranges, notBefore: now, count: 1 });
    if (slot) return { dateKey, hhmm: slot.hhmm };
  }
  return null;
}
