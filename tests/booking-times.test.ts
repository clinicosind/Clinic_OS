import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { bookingTimeWarning, nextFreeSlot, parseShift } from "@saarthi/core/domain/shifts";
import { findNextAvailableSlots } from "@saarthi/core/domain/bookings";
import { buildIstIso } from "@saarthi/core/domain/ist-time";
import type { Booking, Doctor } from "@saarthi/core/types";

const doctor = { id: "d1", displayName: "Suresh", shiftLabel: "10:00 AM – 2:00 PM", status: "ON_TIME" } as Doctor;
const day = "2027-01-04";
const booked = (from: string, to: string) => ({
  id: from, doctorId: "d1", state: "CONFIRMED", patientName: "Mahesh", startsAt: buildIstIso(day, from), endsAt: buildIstIso(day, to),
}) as Booking;
const warn = (from: string, to: string, now = buildIstIso("2027-01-01", "09:00"), label = doctor.shiftLabel) =>
  bookingTimeWarning({ doctor: { ...doctor, shiftLabel: label }, startsAt: buildIstIso(day, from), endsAt: buildIstIso(day, to), now: new Date(now) });

test("shift text is read the way clinics write it", () => {
  assert.deepEqual(parseShift("10:00 AM – 2:00 PM"), [{ from: 600, to: 840 }]);
  assert.deepEqual(parseShift("10-2 pm"), [{ from: 600, to: 840 }]);
  assert.deepEqual(parseShift("9:30 am to 1 pm, 5 pm to 8 pm"), [{ from: 570, to: 780 }, { from: 1020, to: 1200 }]);
  assert.deepEqual(parseShift("17:00-20:30"), [{ from: 1020, to: 1230 }]);
  for (const unclear of ["", "Mornings", "On call", "25:00 - 99:00"]) assert.deepEqual(parseShift(unclear), [], unclear);
});

test("a booking outside the doctor's shift is pointed out", () => {
  assert.match(warn("17:00", "17:20") ?? "", /Suresh.*10:00 AM – 2:00 PM/);
  assert.match(warn("13:50", "14:10") ?? "", /shift/);
  assert.equal(warn("10:00", "10:20"), null);
  assert.equal(warn("13:40", "14:00"), null);
  assert.equal(warn("17:00", "17:20", undefined, "On call"), null, "no guess when the shift can't be read");
  assert.match(warn("10:00", "10:20", buildIstIso(day, "11:00")) ?? "", /already passed/);
});

test("a new booking starts at the next free time in the shift", () => {
  const next = (now: string, bookings: Booking[] = [], d = doctor) =>
    nextFreeSlot({ doctor: d, durationMinutes: 20, existingBookings: bookings, now: new Date(now) });
  assert.deepEqual(next(buildIstIso(day, "08:00")), { dateKey: day, hhmm: "10:00" });
  assert.deepEqual(next(buildIstIso(day, "10:05"), [booked("10:20", "10:40")]), { dateKey: day, hhmm: "10:40" });
  assert.deepEqual(next(buildIstIso(day, "17:00")), { dateKey: "2027-01-05", hhmm: "10:00" });
  assert.equal(next(buildIstIso(day, "08:00"), [], { ...doctor, status: "ON_LEAVE" }), null);
  assert.deepEqual(next(buildIstIso(day, "08:00"), [], { ...doctor, shiftLabel: "On call" }), { dateKey: day, hhmm: "09:00" });
});

test("suggested times stay inside the shift and are never in the past", () => {
  const slots = findNextAvailableSlots({ doctor, dateKey: day, fromTime: "13:20", existingBookings: [booked("13:20", "13:40")],
    ranges: parseShift(doctor.shiftLabel), notBefore: new Date(buildIstIso(day, "09:00")) });
  assert.deepEqual(slots.map((slot) => slot.hhmm), ["13:40"]);
});

test("WhatsApp consent is never ticked for the patient", () => {
  const view = fs.readFileSync(path.resolve(import.meta.dirname, "../apps/web/src/components/views/PatientsView.tsx"), "utf8");
  assert.doesNotMatch(view, /name="whatsappConsent" defaultChecked(?!=)/);
  assert.match(view, /name="whatsappConsent"/);
});

test("nothing in the app is written smaller than 13px", () => {
  const web = path.resolve(import.meta.dirname, "../apps/web");
  for (const file of fs.readdirSync(web, { recursive: true, encoding: "utf8" })) {
    if (!/^(app|src)\/.*\.(css|tsx)$/.test(file)) continue;
    const text = fs.readFileSync(path.join(web, file), "utf8");
    for (const [found, size] of text.matchAll(/font-?size: ?"?([\d.]+)(?:px)?/gi)) {
      if (!/em/.test(found)) assert.ok(Number(size) >= 13, `${file}: ${found}`);
    }
  }
});
