// Saarthi works for a clinic of any kind, tested against the real database rules.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { buildIstIso, getIstDateKey } from "@saarthi/core/domain/ist-time";
import { cleanSpecialty, specialtyLabel, specialtyProblem, visitSpecialty } from "@saarthi/core/domain/specialty";
import { applyMigrations, clientFor, openClinic, openDatabase, signIn } from "./helpers/clinic-db.ts";
import { agreed } from "./helpers/consent.ts";

const person = {
  fullName: "Suresh Test", phoneE164: "9000000001", age: 34, sex: "Male", preferredLanguage: "Hindi" as const,
  allergies: "", consent: agreed(),
};
const must = <T,>(res: { ok: true; data: T } | { ok: false; error: string }): T => {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.data;
};

test("a doctor of any specialty can be saved, booked and write a note", async () => {
  const { owner } = await openClinic();
  const doctor = must(await owner.repo.addDoctor({ displayName: "Suresh", specialty: "  Diabetes   and thyroid ", shiftLabel: "10:00 AM – 2:00 PM" }, owner.actor));
  assert.equal(doctor.specialty, "Diabetes and thyroid");
  // Nobody asks a patient for a specialty.
  const patient = must(await owner.repo.registerPatient(person, owner.actor));
  const visit = must(await owner.repo.createBooking({
    patientId: patient.id, doctorId: doctor.id, patientName: patient.fullName, patientPhone: patient.phoneE164, doctorName: doctor.displayName,
    specialty: doctor.specialty, startsAt: buildIstIso(getIstDateKey(), "10:00"), endsAt: buildIstIso(getIstDateKey(), "10:20"),
    state: "CONFIRMED", source: "STAFF", visitType: "New patient", language: "Hindi", intent: "Check-up",
  }, owner.actor));
  assert.equal(visit.specialty, "Diabetes and thyroid");
  const note = must(await owner.repo.saveNoteDraft({
    patientId: patient.id, bookingId: visit.id, patientName: patient.fullName, specialty: visit.specialty, chiefComplaint: "Check-up",
    workingDiagnosis: "", prescription: [], followUpDate: null, followUpReason: "", followUpPriority: "ROUTINE",
  }, owner.actor));
  assert.equal(note.specialty, "Diabetes and thyroid");
  const edited = must(await owner.repo.updateDoctor(doctor.id, { specialty: "ENT" }, owner.actor));
  assert.equal(edited.specialty, "ENT");
  // And it is still there after a reload.
  const all = must(await owner.repo.loadAll());
  assert.deepEqual([all.doctors[0].specialty, all.bookings[0].specialty, all.notes[0].specialty], ["ENT", "Diabetes and thyroid", "Diabetes and thyroid"]);
});

test("an empty specialty is saved as general, and one that is too long is refused by the database", async () => {
  const { db, owner } = await openClinic();
  const doctor = must(await owner.repo.addDoctor({ displayName: "Suresh", specialty: "", shiftLabel: "" }, owner.actor));
  assert.equal(specialtyLabel(doctor.specialty), "General");
  const { error } = await clientFor(db, owner.actor.id).from("doctors").update({ specialty: "x".repeat(61) }).eq("id", doctor.id);
  assert.match(error?.message ?? "", /doctors_specialty_check/);
});

test("a clinic already in use keeps its skin and bone doctors", async () => {
  const db = await openDatabase("202612300001");
  const repo = signIn(db, "owner");
  must(await repo.createClinic({ clinicName: "Suresh Clinic", isDoctor: false }));
  const owner = { repo, actor: { id: "owner", name: "Suresh", role: "ADMINISTRATOR" as const, isOwner: true, isDoctor: false } };
  const before = must(await owner.repo.addDoctor({ displayName: "Suresh", specialty: "ORTHOPAEDICS", shiftLabel: "" }, owner.actor));
  await db.exec("reset role");
  await applyMigrations(db, "202612300001");
  await db.exec("set role authenticated");
  const [doctor] = must(await owner.repo.loadAll()).doctors;
  assert.equal(doctor.id, before.id);
  assert.equal(specialtyLabel(doctor.specialty), "Orthopaedics");
});

test("typed specialties are tidied, and old codes read as words", () => {
  assert.equal(cleanSpecialty("  Eye   care "), "Eye care");
  assert.equal(specialtyLabel("DERMATOLOGY"), "Dermatology");
  assert.equal(specialtyLabel("Eye care"), "Eye care");
  assert.equal(specialtyProblem(""), null);
  assert.match(specialtyProblem("x")!, /2 to 60/);
  assert.equal(visitSpecialty({ specialty: "ENT" }, []), "ENT");
  assert.equal(visitSpecialty(null, [{ specialty: "ENT" }]), "ENT");
  assert.equal(visitSpecialty(null, [{ specialty: "ENT" }, { specialty: "Dentistry" }]), "GENERAL");
});

test("no screen or page assumes a skin or bone clinic", () => {
  const files = fs.globSync("{apps/web/{app,src},apps/mobile/src,packages/core/src}/**/*.{ts,tsx}")
    .filter((f) => !/node_modules|domain.specialty\.ts$/.test(f));
  assert.ok(files.length > 50);
  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    assert.ok(!/DERMATOLOGY|ORTHOPAEDICS|"Derm"|"Ortho"/.test(source), `${file} uses an old specialty code`);
    assert.ok(!/(dermatology|skin) (and|or) orthopaedics/i.test(source), `${file} speaks only to skin and bone clinics`);
  }
});
