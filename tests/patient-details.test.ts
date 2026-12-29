// Which number staff call, and changing a patient's details without losing a colleague's work.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { clearsAllergies, contactPhone, patientChanges, patientProblem } from "@saarthi/core/domain/patients";
import { createSandboxRepository } from "@saarthi/core/store/sandbox-repository";
import { buildMobileDemo } from "../apps/mobile/src/lib/demo.ts";
import { openClinic } from "./helpers/clinic-db.ts";
import { agreed } from "./helpers/consent.ts";

const mahesh = {
  fullName: "Mahesh Test", phoneE164: "9000000001", age: 34, sex: "Male", preferredLanguage: "Hindi" as const,
  primarySpecialty: "DERMATOLOGY" as const, allergies: "Penicillin", consent: agreed(),
};
const noteFor = (patientId: string) => ({
  patientId, bookingId: null, patientName: "Mahesh Test", specialty: "DERMATOLOGY" as const,
  chiefComplaint: "Itchy rash on both arms", workingDiagnosis: "Contact dermatitis", prescription: [],
  followUpDate: "2027-01-11", followUpReason: "Check the rash", followUpPriority: "ROUTINE" as const,
});

test("a follow-up made by signing a note has the patient's number, and WhatsApp only with consent", async () => {
  const { staff: [reception, doctor] } = await openClinic("RECEPTIONIST", "DOCTOR");
  for (const [phoneE164, whatsappConsent, channel] of [["9000000001", false, "SMS"], ["9000000002", true, "WHATSAPP"]] as const) {
    const saved = await reception.repo.registerPatient({ ...mahesh, phoneE164, consent: agreed({ whatsapp: whatsappConsent }) }, reception.actor);
    assert.ok(saved.ok);
    const signed = await doctor.repo.approveAndLockNote(noteFor(saved.data.id), doctor.actor);
    assert.ok(signed.ok, signed.ok ? "" : signed.error);
    assert.equal(signed.data.createdFollowUp?.patientPhone, `+91${phoneE164}`);
    assert.equal(signed.data.createdFollowUp?.channel, channel);
  }
});

test("staff are shown the patient's current number, not an old or missing copy", () => {
  const patients = [{ id: "p1", phoneE164: "+919000000009" }];
  assert.equal(contactPhone({ patientId: "p1", patientPhone: "" }, patients), "+919000000009");
  assert.equal(contactPhone({ patientId: "p1", patientPhone: "+919000000001" }, patients), "+919000000009");
  assert.equal(contactPhone({ patientId: null, patientPhone: "+919000000001" }, patients), "+919000000001");
  assert.equal(contactPhone({ patientId: "gone", patientPhone: "" }, patients), "");
});

test("no website screen shows a record's code where a number belongs", () => {
  const view = fs.readFileSync("apps/web/src/components/views/FollowUpsView.tsx", "utf8");
  assert.doesNotMatch(view, /patientPhone \|\| item\.id/);
});

test("saving an old copy of the form keeps an allergy a colleague added meanwhile", async () => {
  const { owner, staff: [reception, followUp] } = await openClinic("RECEPTIONIST", "FOLLOWUP_STAFF");
  const saved = await reception.repo.registerPatient(mahesh, reception.actor);
  assert.ok(saved.ok);
  const opened = saved.data;
  assert.ok((await owner.repo.updatePatient(opened.id, { allergies: "Penicillin, Ibuprofen" }, owner.actor)).ok);

  const changes = patientChanges(opened, { ...opened, phoneE164: "90000 00005", age: 35 });
  assert.deepEqual(changes, { phoneE164: "+919000000005", age: 35 });
  const updated = await followUp.repo.updatePatient(opened.id, changes, followUp.actor);
  assert.ok(updated.ok, updated.ok ? "" : updated.error);
  assert.deepEqual([updated.data.allergies, updated.data.phoneE164, updated.data.age], ["Penicillin, Ibuprofen", "+919000000005", 35]);
  const all = await owner.repo.loadAll();
  assert.ok(all.ok && all.data.auditLog.some((a) => a.action === "patient.updated" && a.actorId === followUp.actor.id));
});

test("only real differences count as changes", () => {
  const patient = buildMobileDemo().patients[0];
  assert.deepEqual(patientChanges(patient, { ...patient, fullName: ` ${patient.fullName} ` }), {});
  assert.deepEqual(patientChanges({ ...patient, allergies: "None reported" }, { ...patient, allergies: "" }), {});
  assert.deepEqual(patientChanges(patient, { ...patient, age: null }), { age: null });
});

test("removing a recorded allergy is noticed, so the app can ask first", () => {
  assert.equal(clearsAllergies("Penicillin", ""), true);
  assert.equal(clearsAllergies("Penicillin", "None known"), true);
  assert.equal(clearsAllergies("Penicillin", "Penicillin, Latex"), false);
  assert.equal(clearsAllergies("None reported", ""), false);
});

test("a patient needs a name, a real mobile number and a sensible age", () => {
  const ok = { fullName: "Mahesh", phone: "90000 00001", age: "" };
  assert.equal(patientProblem(ok), null);
  assert.match(patientProblem({ ...ok, fullName: " " })!, /name/);
  assert.match(patientProblem({ ...ok, phone: "12345" })!, /mobile number/);
  for (const age of ["-1", "abc", "121", "3.5"]) assert.match(patientProblem({ ...ok, age })!, /age/, age);
});

test("a family can share a number, but the same name and number can't be saved twice, live or in the phone demo", async () => {
  const { owner } = await openClinic();
  const demo = createSandboxRepository({ seed: buildMobileDemo });
  for (const { repo, actor } of [owner, { repo: demo, actor: owner.actor }]) {
    const first = await repo.registerPatient(mahesh, actor);
    const second = await repo.registerPatient({ ...mahesh, fullName: "Suresh Test", phoneE164: "9000000002" }, actor);
    assert.ok(first.ok && second.ok);
    const child = await repo.registerPatient({ ...mahesh, fullName: "Ramesh Test" }, actor);
    assert.ok(child.ok, "same number, another person");
    const res = await repo.updatePatient(second.data.id, { fullName: mahesh.fullName, phoneE164: mahesh.phoneE164 }, actor);
    assert.equal(res.ok, false);
    assert.equal(res.ok ? "" : res.code, "DUPLICATE_PATIENT");
    assert.ok((await repo.updatePatient(second.data.id, { phoneE164: "9000000002" }, actor)).ok, "its own number is fine");
  }
});

test("the phone keyboard never autocorrects medicines, allergies or names", () => {
  const ui = fs.readFileSync("apps/mobile/src/components/ui.tsx", "utf8");
  assert.match(ui, /<TextInput[^>]*autoCorrect=\{false\}[^>]*\{\.\.\.input\}/);
});
