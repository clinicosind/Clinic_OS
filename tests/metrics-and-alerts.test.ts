import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { computeClinicMetrics } from "@saarthi/core/domain/metrics";
import { buildIstIso } from "@saarthi/core/domain/ist-time";
import type { Booking, Doctor, FollowUpTask } from "@saarthi/core/types";

const root = path.resolve(import.meta.dirname, "..");

test("empty clinic computes zero metrics and zero false alerts", () => {
  const metrics = computeClinicMetrics(
    { bookings: [], doctors: [], patients: [], notes: [], followUps: [] },
    new Date(buildIstIso("2026-12-26", "12:00")),
  );

  assert.equal(metrics.appointmentsTodayCount, 0);
  assert.equal(metrics.pendingApprovalsCount, 0);
  assert.equal(metrics.activeDoctorsCount, 0);
  assert.equal(metrics.needsReassignBookings.length, 0);
  assert.equal(metrics.followUpStats.overdue, 0);
  assert.equal(metrics.alerts.length, 0);
});

test("populated clinic computes real today counts, leave-reassignment alerts, and follow-up pulse", () => {
  const now = new Date(buildIstIso("2026-12-26", "12:00"));
  const doctor = (id: string, status: Doctor["status"] = "ON_TIME") =>
    ({ id, status, active: true }) as Doctor;
  const booking = (id: string, doctorId: string, time: string, state: Booking["state"]) =>
    ({ id, doctorId, state, startsAt: buildIstIso("2026-12-26", time), patientName: "Mahesh" }) as Booking;
  const task = (day: string, state: FollowUpTask["state"]) =>
    ({ id: day, dueAt: buildIstIso(day, "10:00"), state }) as FollowUpTask;
  const metrics = computeClinicMetrics({
    doctors: [doctor("d1"), doctor("d2", "RUNNING_LATE"), doctor("d3"), doctor("d4"), doctor("away", "ON_LEAVE")],
    bookings: [
      booking("b1", "d1", "10:00", "REVIEW_REQUESTED"), booking("b2", "d2", "11:00", "REVIEW_REQUESTED"),
      booking("b3", "d1", "12:00", "CONFIRMED"), booking("b4", "away", "13:00", "CONFIRMED"),
    ],
    patients: [],
    notes: [],
    followUps: [task("2026-12-24", "DUE"), task("2026-12-26", "SCHEDULED"), task("2026-12-25", "COMPLETED")],
  }, now);

  assert.equal(metrics.appointmentsTodayCount, 4);
  assert.equal(metrics.pendingApprovalsCount, 2);
  assert.equal(metrics.activeDoctorsCount, 4); // 4 active, 1 on leave
  assert.equal(metrics.onLeaveDoctorsCount, 1);
  assert.equal(metrics.needsReassignBookings.length, 1);
  assert.equal(metrics.followUpStats.overdue, 1);
  assert.equal(metrics.followUpStats.dueToday, 1);
  assert.equal(metrics.followUpStats.completed, 1);

  // Actionable alerts should flag pending approvals, doctor-on-leave reassignments, and overdue follow-ups
  assert.ok(metrics.alerts.some((a) => a.targetView === "Approvals"));
  assert.ok(metrics.alerts.some((a) => a.targetView === "Clinic calendar"));
  assert.ok(metrics.alerts.some((a) => a.targetView === "Follow-ups"));
});

test("app/app/page.tsx has zero hardcoded fake metrics or stale placeholder dates", () => {
  const pageSrc = fs.readFileSync(path.join(root, "apps", "web", "app", "app", "page.tsx"), "utf8");
  assert.doesNotMatch(pageSrc, /THURSDAY,\s*24\s*JULY/i);
  assert.doesNotMatch(pageSrc, /₹18\.5k/);
  assert.doesNotMatch(pageSrc, /Allergic contact dermatitis/);
  assert.doesNotMatch(pageSrc, /initialBookings|initialDoctors|initialPatients/);
});
