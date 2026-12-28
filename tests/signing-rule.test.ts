// Who may sign a clinical note: someone with the Doctor role, or the clinic's owner once they
// have marked themselves as a doctor. Checked against the real database rules, including people
// who skip the app and call the database directly.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { canSignClinicalNote, formatRoleLabel } from "@saarthi/core/domain/permissions";
import { clientFor, openClinic, openDatabase, signIn, type Person } from "./helpers/clinic-db.ts";

const note = {
  patientId: null, bookingId: null, patientName: "Mahesh", specialty: "DERMATOLOGY" as const,
  chiefComplaint: "Itchy rash on both arms", workingDiagnosis: "Contact dermatitis", prescription: [],
  followUpDate: null, followUpReason: "", followUpPriority: "ROUTINE" as const,
};

const clinicOf = async (person: Person) => {
  const all = await person.repo.loadAll();
  assert.ok(all.ok);
  return all.data.workspace.clinicId;
};

/** A signature sent straight to the database, without the app's own checks. */
const signDirectly = async (db: Awaited<ReturnType<typeof openDatabase>>, id: string, clinicId: string) =>
  (await clientFor(db, id).from("consultation_notes").insert({
    clinic_id: clinicId, patient_name_snapshot: "Mahesh", author_id: id, author_name_snapshot: id, specialty: "DERMATOLOGY",
    note_state: "APPROVED_LOCKED", signed_by: id, approved_at: new Date().toISOString(), content_hash: "x",
  } as never)).error?.message ?? "signed";

const mark = (db: Awaited<ReturnType<typeof openDatabase>>, id: string, clinicId: string, value = true) =>
  clientFor(db, id).rpc("set_owner_is_doctor", { p_clinic_id: clinicId, p_is_doctor: value });

test("an owner can sign only after marking themselves as a doctor, and it is recorded", async () => {
  const { db, owner } = await openClinic();
  const clinicId = await clinicOf(owner);
  assert.match(await signDirectly(db, "owner", clinicId), /row-level security/);
  assert.equal((await owner.repo.approveAndLockNote(note, owner.actor)).ok, false);

  const marked = await owner.repo.setOwnerIsDoctor(true, owner.actor);
  assert.ok(marked.ok, marked.ok ? "" : marked.error);
  const all = await signIn(db, "owner").loadAll();
  assert.ok(all.ok);
  assert.deepEqual([all.data.workspace.role, all.data.workspace.isOwner, all.data.workspace.isDoctor], ["ADMINISTRATOR", true, true]);
  assert.ok(all.data.auditLog.some((entry) => entry.action === "owner.marked_as_doctor" && entry.actorId === "owner"));

  const signed = await owner.repo.approveAndLockNote(note, { ...owner.actor, isDoctor: true });
  assert.ok(signed.ok, signed.ok ? "" : signed.error);
});

test("undoing the mark stops new signatures and leaves signed notes exactly as they were", async () => {
  const { db, owner } = await openClinic();
  const clinicId = await clinicOf(owner);
  await owner.repo.setOwnerIsDoctor(true, owner.actor);
  assert.ok((await owner.repo.approveAndLockNote(note, { ...owner.actor, isDoctor: true })).ok);
  const read = async () => (await clientFor(db, "owner").from("consultation_notes").select("*")).data;
  const before = await read();

  assert.ok((await owner.repo.setOwnerIsDoctor(false, owner.actor)).ok);
  assert.deepEqual(await read(), before);
  assert.match(await signDirectly(db, "owner", clinicId), /row-level security/);

  // Marking again doesn't unlock anything either.
  await owner.repo.setOwnerIsDoctor(true, owner.actor);
  await clientFor(db, "owner").from("consultation_notes").update({ chief_complaint: "changed" }).eq("clinic_id", clinicId);
  assert.deepEqual(await read(), before);
});

test("nobody else can sign or get the mark, even by calling the database directly", async () => {
  const { db, owner, staff } = await openClinic("ADMINISTRATOR", "RECEPTIONIST", "FOLLOWUP_STAFF");
  const clinicId = await clinicOf(owner);
  await owner.repo.setOwnerIsDoctor(true, owner.actor);

  for (const person of staff) {
    const id = person.actor.id;
    const direct = clientFor(db, id);
    assert.match((await mark(db, id, clinicId)).error?.message ?? "", /OWNER_ONLY/, id);
    assert.equal((await person.repo.setOwnerIsDoctor(true, { ...person.actor, isOwner: true })).ok, false, id);
    for (const change of [{ is_doctor: true }, { role: "DOCTOR" }, { is_owner: true }]) {
      assert.match((await direct.from("clinic_memberships").update(change as never).eq("user_id", id)).error?.message ?? "",
        /permission denied/, `${id} ${JSON.stringify(change)}`);
    }
    assert.match((await direct.from("clinic_memberships").insert(
      { clinic_id: clinicId, user_id: `${id}-2`, role: "DOCTOR" } as never)).error?.message ?? "", /permission denied/, id);
    // Changing who created the clinic doesn't make anyone its owner.
    await direct.from("clinics").update({ created_by: id } as never).eq("id", clinicId);
    assert.match((await mark(db, id, clinicId)).error?.message ?? "", /OWNER_ONLY/, id);
    assert.match(await signDirectly(db, id, clinicId), /row-level security/, id);
    assert.equal((await person.repo.approveAndLockNote(note, { ...person.actor, role: "DOCTOR", isOwner: true, isDoctor: true })).ok, false, id);
  }
});

test("an owner can't mark another administrator, and one clinic's owner has no say in another", async () => {
  const { db, owner, staff: [admin] } = await openClinic("ADMINISTRATOR");
  const clinicId = await clinicOf(owner);
  await owner.repo.setOwnerIsDoctor(true, owner.actor);
  assert.match((await clientFor(db, "owner").from("clinic_memberships").update({ is_doctor: true } as never)
    .eq("user_id", admin.actor.id)).error?.message ?? "", /permission denied/);
  assert.match(await signDirectly(db, admin.actor.id, clinicId), /row-level security/);

  const other = signIn(db, "rakesh");
  assert.ok((await other.createClinic({ clinicName: "Rakesh Bone Clinic", isDoctor: true })).ok);
  assert.match((await mark(db, "rakesh", clinicId)).error?.message ?? "", /OWNER_ONLY/);
  assert.match(await signDirectly(db, "rakesh", clinicId), /row-level security/);
});

test("staff with the Doctor role still sign as before", async () => {
  const { staff: [doctor] } = await openClinic("DOCTOR");
  assert.ok((await doctor.repo.approveAndLockNote(note, doctor.actor)).ok);
});

test("the screens on the website and phone follow the same rule", () => {
  assert.equal(canSignClinicalNote({ role: "DOCTOR" }), true);
  assert.equal(canSignClinicalNote({ role: "ADMINISTRATOR", isOwner: true, isDoctor: true }), true);
  assert.equal(canSignClinicalNote({ role: "ADMINISTRATOR", isOwner: true }), false);
  assert.equal(canSignClinicalNote({ role: "ADMINISTRATOR", isDoctor: true }), false);
  assert.equal(canSignClinicalNote({ role: "RECEPTIONIST" }), false);
  assert.equal(formatRoleLabel("ADMINISTRATOR", true, true), "Doctor and owner");
  const root = path.resolve(import.meta.dirname, "..", "apps");
  for (const file of ["web/src/components/views/ConsultationsView.tsx", "mobile/src/app/note/[patientId].tsx"]) {
    assert.match(fs.readFileSync(path.join(root, file), "utf8"), /canSignClinicalNote\(actor\)/, file);
  }
});

test("a clinic made before this change keeps working, with nobody marked", async () => {
  const { owner } = await openClinic("DOCTOR");
  const all = await owner.repo.loadAll();
  assert.ok(all.ok);
  assert.equal(all.data.workspace.isDoctor, false);
});

test("administrators can rename the clinic, and other staff can't", async () => {
  const { db, owner, staff } = await openClinic("ADMINISTRATOR", "RECEPTIONIST", "FOLLOWUP_STAFF");
  assert.equal((await owner.repo.renameClinic(" ", owner.actor)).ok, false);
  assert.ok((await owner.repo.renameClinic(" Suresh and Rakesh Clinic ", owner.actor)).ok);
  const seen = await signIn(db, "owner").loadAll();
  assert.ok(seen.ok);
  assert.equal(seen.data.workspace.clinicName, "Suresh and Rakesh Clinic");
  assert.ok((await staff[0].repo.renameClinic("Suresh Clinic", staff[0].actor)).ok);
  for (const person of staff.slice(1)) {
    assert.equal((await person.repo.renameClinic("Mine", { ...person.actor, role: "ADMINISTRATOR" })).ok, false);
    await clientFor(db, person.actor.id).from("clinics").update({ name: "Mine" } as never).eq("id", await clinicOf(owner));
  }
  const after = await signIn(db, "owner").loadAll();
  assert.ok(after.ok);
  assert.equal(after.data.workspace.clinicName, "Suresh Clinic");
});
