import { View } from "react-native";

import { addDaysToIstDate, formatIstWeekdayShort, getIstDateKey } from "@saarthi/core/domain/ist-time";
import { hasNoKnownAllergies } from "@saarthi/core/domain/allergies";
import type { Doctor } from "@saarthi/core/types";
import { useClinic } from "../lib/clinic";
import { bookableSlots } from "../lib/slots";
import { Chips, Empty, Notice, Pill } from "./ui";

export function AllergyBanner({ allergies }: { allergies: string }) {
  return hasNoKnownAllergies(allergies) ? (
    <Notice tone="good">No known allergies on file</Notice>
  ) : (
    <Notice tone="bad">⚠ ALLERGY ALERT: {allergies}. Check before prescribing.</Notice>
  );
}

export function DayChips({ label, days = 7, value, onChange }: {
  label?: string;
  days?: number;
  value: string;
  onChange: (dateKey: string) => void;
}) {
  const today = getIstDateKey();
  const options = Array.from({ length: days }, (_, i) => {
    const key = addDaysToIstDate(today, i);
    return { value: key, label: i === 0 ? "Today" : i === 1 ? "Tomorrow" : formatIstWeekdayShort(key) };
  });
  return <Chips oneLine label={label} options={options} value={value} onChange={onChange} />;
}

export type SlotChoice = { doctorId: string; dateKey: string; minutes: number; startsAt: string; endsAt: string };

/** Doctor, day and a free time. Taken times are never shown, so a clash can't be picked here. */
export function SlotPicker({ value, onChange, ignoreBookingId }: {
  value: SlotChoice;
  onChange: (next: SlotChoice) => void;
  ignoreBookingId?: string;
}) {
  const { doctors, bookings } = useClinic();
  const doctor = doctors.find((d) => d.id === value.doctorId);
  const slots = doctor
    ? bookableSlots({ doctor, dateKey: value.dateKey, durationMinutes: value.minutes, existingBookings: bookings, ignoreBookingId })
    : [];
  // A different doctor, day or length can make the chosen time wrong, so it is cleared.
  const change = (patch: Partial<SlotChoice>) => onChange({ ...value, ...patch, startsAt: "", endsAt: "" });
  const doctorLabel = (d: Doctor) =>
    d.displayName + (d.status === "ON_LEAVE" ? " (on leave)" : d.status === "RUNNING_LATE" ? " (running late)" : "");
  return (
    <View style={{ gap: 14 }}>
      <Chips label="Doctor" options={doctors.map((d) => ({ value: d.id, label: doctorLabel(d) }))}
        value={value.doctorId} onChange={(doctorId) => change({ doctorId })} />
      <DayChips label="Day" days={14} value={value.dateKey} onChange={(dateKey) => change({ dateKey })} />
      <Chips label="Length" options={[...new Set([15, 20, 30, 45, value.minutes])].sort((a, b) => a - b).map((m) => ({ value: String(m), label: `${m} min` }))}
        value={String(value.minutes)} onChange={(m) => change({ minutes: Number(m) })} />
      {doctor?.status === "ON_LEAVE" ? (
        <Notice tone="warn">{doctor.displayName} is on leave. Choose another doctor.</Notice>
      ) : slots.length === 0 ? (
        <Empty>No free times on this day.</Empty>
      ) : (
        <Chips label="Free times (IST)" options={slots.map((x) => ({ value: x.startsAt, label: x.label }))}
          value={value.startsAt || null}
          onChange={(startsAt) => onChange({ ...value, startsAt, endsAt: slots.find((x) => x.startsAt === startsAt)!.endsAt })} />
      )}
    </View>
  );
}

export function BookingState({ state }: { state: string }) {
  const [tone, label] =
    state === "REVIEW_REQUESTED" ? (["warn", "Needs approval"] as const)
    : state === "CONFIRMED" || state === "APPROVED" ? (["good", "Confirmed"] as const)
    : state === "COMPLETED" ? (["plain", "Completed"] as const)
    : state === "REJECTED" ? (["bad", "Rejected"] as const)
    : (["bad", "Cancelled"] as const);
  return <Pill tone={tone}>{label}</Pill>;
}
