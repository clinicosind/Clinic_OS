import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { nextFirstStep } from "@saarthi/core/domain/first-steps";
import {
  canInviteStaff, canManageAutomationRules, canManageDoctors, canSignClinicalNote, canViewAuditLog,
} from "@saarthi/core/domain/permissions";
import { clientFor, openClinic, openDatabase, signIn } from "./helpers/clinic-db.ts";

const web = path.resolve(import.meta.dirname, "..", "apps", "web");

test("nothing on the website offers a sandbox, sample clinic or role switch", () => {
  const shipped = ["app", "src"].flatMap((dir) =>
    fs.readdirSync(path.join(web, dir), { recursive: true, encoding: "utf8" })
      .filter((f) => /\.(tsx?|css)$/.test(f)).map((f) => path.join(web, dir, f)));
  for (const file of shipped) {
    assert.doesNotMatch(fs.readFileSync(file, "utf8"), /sandbox|switchRole|sample clinic|Voice desk/i, path.relative(web, file));
  }
});

test("staff screens use plain words, not the names of our tools", () => {
  const screens = [
    "src/components/AuthScreen.tsx", "src/components/ClinicSetup.tsx", "app/app/page.tsx",
    ...fs.readdirSync(path.join(web, "src/components/views")).map((f) => `src/components/views/${f}`),
  ];
  for (const file of screens) {
    const text = fs.readFileSync(path.join(web, file), "utf8")
      .split("\n").filter((line) => !/^\s*(import|} from)|isClerk|isSupabase/.test(line)).join("\n");
    assert.doesNotMatch(text, /\bRBAC\b|\bRLS\b|Row Level|\bOTP\b|Supabase|Clerk (auth|live|keys)|API_KEY|SHA-256/i, file);
  }
});

/** Counts every clinic, not just those one person may see. */
async function countClinics(db: Awaited<ReturnType<typeof openDatabase>>) {
  await db.exec("reset role");
  const { rows } = await db.query("select 1 from clinics");
  await db.exec("set role authenticated");
  return rows.length;
}

test("a new person names their clinic before anything is created", async () => {
  const db = await openDatabase();
  const repo = signIn(db, "suresh");
  const first = await repo.loadAll();
  assert.ok(!first.ok);
  assert.equal(first.code, "CLINIC_SETUP_NEEDED");
  assert.equal(await countClinics(db), 0);

  assert.equal((await repo.createClinic({ clinicName: "  ", isDoctor: false })).ok, false);
  const made = await repo.createClinic({ clinicName: " Suresh Skin Clinic ", isDoctor: false });
  assert.ok(made.ok);
  assert.deepEqual([made.data.clinicName, made.data.role, made.data.isOwner], ["Suresh Skin Clinic", "ADMINISTRATOR", true]);

  // Signing in again goes straight to the same clinic, and asking twice doesn't make a second one.
  const again = signIn(db, "suresh");
  const [a, b] = await Promise.all([again.loadAll(), again.loadAll()]);
  assert.ok(a.ok && b.ok);
  assert.equal(a.data.workspace.clinicId, made.data.clinicId);
  assert.deepEqual([a.data.doctors, a.data.patients, a.data.bookings], [[], [], []]);
  assert.equal((await signIn(db, "suresh").createClinic({ clinicName: "Second", isDoctor: false })).ok, true);
  assert.equal(await countClinics(db), 1);
});

test("an owner who is a doctor can run the clinic and sign notes alone", async () => {
  const db = await openDatabase();
  const repo = signIn(db, "suresh");
  const made = await repo.createClinic({ clinicName: "Suresh Skin Clinic", isDoctor: true });
  assert.ok(made.ok);
  const actor = { id: "suresh", name: "Suresh", role: made.data.role, isOwner: made.data.isOwner, isDoctor: made.data.isDoctor };
  const doctor = await repo.addDoctor({ displayName: "Suresh", specialty: "DERMATOLOGY", shiftLabel: "10 AM – 2 PM" }, actor);
  assert.ok(doctor.ok, doctor.ok ? "" : doctor.error);
  assert.ok((await repo.inviteStaff("mahesh@example.com", "RECEPTIONIST", actor)).ok);
  const signed = await repo.approveAndLockNote({
    patientId: null, bookingId: null, patientName: "Mahesh", specialty: "DERMATOLOGY",
    chiefComplaint: "Itchy rash on both arms", workingDiagnosis: "Contact dermatitis", prescription: [],
    followUpDate: "2027-01-10", followUpReason: "Check the rash", followUpPriority: "ROUTINE",
  }, actor);
  assert.ok(signed.ok, signed.ok ? "" : signed.error);
  assert.ok(signed.data.createdFollowUp);
  const all = await signIn(db, "suresh").loadAll();
  assert.ok(all.ok);
  assert.ok(all.data.auditLog.length > 0, "owners can read the activity record");
});

test("an invited person gets the invited role and never sees the clinic setup step", async () => {
  const { staff, owner } = await openClinic("RECEPTIONIST", "DOCTOR", "FOLLOWUP_STAFF");
  const clinic = await owner.repo.loadAll();
  assert.ok(clinic.ok);
  for (const [i, role] of ["RECEPTIONIST", "DOCTOR", "FOLLOWUP_STAFF"].entries()) {
    const seen = await staff[i].repo.loadAll();
    assert.ok(seen.ok);
    assert.deepEqual([seen.data.workspace.clinicId, seen.data.workspace.role, seen.data.workspace.isOwner],
      [clinic.data.workspace.clinicId, role, false]);
  }
});

test("asking for a bigger role than your membership changes nothing", async () => {
  const { db, staff: [reception] } = await openClinic("RECEPTIONIST");
  // The browser can send any role it likes; the database must answer with the saved one.
  for (const wanted of ["ADMINISTRATOR", "DOCTOR", "OWNER"]) {
    const { data } = await clientFor(db, "receptionist").rpc("bootstrap_my_workspace", {
      p_full_name: "x", p_email: "owner@example.com", p_clinic_name: "Mine", p_requested_role: wanted,
    });
    assert.equal((data as { role: string; is_owner: boolean }).role, "RECEPTIONIST");
    assert.equal((data as { role: string; is_owner: boolean }).is_owner, false);
  }
  const again = await signIn(db, "receptionist").createClinic({ clinicName: "Mine", isDoctor: false });
  assert.ok(again.ok);
  assert.equal(again.data.role, "RECEPTIONIST");

  // Even an app that wrongly believes it is an administrator is refused.
  const fake = { ...reception.actor, role: "ADMINISTRATOR" as const, isOwner: true };
  assert.equal((await reception.repo.inviteStaff("mahesh@example.com", "ADMINISTRATOR", fake)).ok, false);
  const raw = await clientFor(db, "receptionist").rpc("invite_staff_member", { p_email: "mahesh@example.com", p_role: "ADMINISTRATOR" });
  assert.match(raw.error?.message ?? "", /Only clinic administrators/);
});

test("the sign-in screen never picks a role, and an unknown role is refused", async () => {
  const gate = fs.readFileSync(path.join(web, "src", "components", "AuthGate.tsx"), "utf8");
  assert.doesNotMatch(gate, /Metadata|ADMINISTRATOR|requestedRole/);
  for (const role of [undefined, "SUPERUSER"]) {
    const table = { select: () => table, eq: () => table, gt: () => table, limit: () => Promise.resolve({ data: [{ role: "x" }], error: null }) };
    const client = { from: () => table, rpc: async () => ({ data: { clinic_id: "c1", role }, error: null }) };
    const repo = (await import("@saarthi/core/store/supabase-repository"))
      .createSupabaseRepository(client as never, { fullName: "Suresh", email: "suresh@example.com" });
    assert.equal((await repo.loadAll()).ok, false, String(role));
  }
});

test("owning the clinic adds administrator rights but not the right to sign notes", () => {
  for (const allowed of [canInviteStaff, canManageDoctors, canManageAutomationRules, canViewAuditLog]) {
    assert.equal(allowed("DOCTOR", true), true, allowed.name);
    assert.equal(allowed("DOCTOR"), false, allowed.name);
  }
  assert.equal(canSignClinicalNote({ role: "ADMINISTRATOR", isOwner: true }), false);
});

test("sign-in problems are explained in plain words", async () => {
  const db = await openDatabase();
  const owner = signIn(db, "owner");
  await owner.createClinic({ clinicName: "Suresh Skin Clinic", isDoctor: false });
  await owner.inviteStaff("mahesh@example.com", "RECEPTIONIST", { id: "owner", name: "O", role: "ADMINISTRATOR", isOwner: true });
  // Signed in, but the sign-in doesn't carry the email address.
  const { createSupabaseRepository } = await import("@saarthi/core/store/supabase-repository");
  const res = await createSupabaseRepository(clientFor(db, "mahesh", null), { fullName: "Mahesh", email: "mahesh@example.com" })
    .createClinic({ clinicName: "Mine", isDoctor: false });
  assert.ok(!res.ok);
  assert.match(res.error, /invitation/i);
  assert.doesNotMatch(res.error, /INVITE_|Clerk|token|claim/);
});

test("an empty clinic is told what to do first: doctor, then patient, then booking", () => {
  const one = [{}];
  assert.equal(nextFirstStep({ doctors: [], patients: [], bookings: [] }), "doctor");
  assert.equal(nextFirstStep({ doctors: one, patients: [], bookings: [] }), "patient");
  assert.equal(nextFirstStep({ doctors: one, patients: one, bookings: [] }), "booking");
  assert.equal(nextFirstStep({ doctors: one, patients: one, bookings: one }), null);
  assert.equal(nextFirstStep({ doctors: [], patients: [], bookings: one }), null);
});
