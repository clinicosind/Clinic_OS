// Consent, the signing time and the activity log, tested against the real database rules.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import type { PGlite } from "@electric-sql/pglite";

import { consentProblem, consentStatus, NOTICE, NOTICE_VERSION } from "@saarthi/core/domain/consent";
import { createSandboxRepository } from "@saarthi/core/store/sandbox-repository";
import { clientFor, openClinic, type Person } from "./helpers/clinic-db.ts";
import { agreed } from "./helpers/consent.ts";

const adult = {
  fullName: "Suresh Test", phoneE164: "9000000001", age: 34 as number | null, sex: "Male", preferredLanguage: "Hindi" as const,
  primarySpecialty: "DERMATOLOGY" as const, allergies: "",
};
const guardian = { givenBy: "GUARDIAN" as const, guardianName: "Ramesh Test", guardianRelation: "Father" };
const dataOf = async ({ repo }: Person) => {
  const all = await repo.loadAll();
  assert.ok(all.ok, all.ok ? "" : all.error);
  return all.data;
};
const answersFor = async (db: PGlite, person: Person) => {
  const { data, error } = await clientFor(db, person.actor.id).from("patient_consents").select("*").order("id");
  assert.equal(error, null);
  return data as Record<string, string | boolean>[];
};
const asDatabaseOwner = async (db: PGlite, sql: string) => {
  await db.exec("reset role");
  try { return await db.query<Record<string, unknown>>(sql); } finally { await db.exec("set role authenticated"); }
};

test("registering a patient saves who agreed, to what, when and to which notice", async () => {
  const { db, staff: [reception] } = await openClinic("RECEPTIONIST");
  const saved = await reception.repo.registerPatient({ ...adult, consent: agreed({ whatsapp: true }) }, reception.actor);
  assert.ok(saved.ok, saved.ok ? "" : saved.error);
  assert.equal(saved.data.whatsappConsent, true);
  const answers = await answersFor(db, reception);
  assert.deepEqual(answers.map((a) => [a.purpose, a.granted]).sort(), [["TREATMENT", true], ["WHATSAPP_REMINDERS", true]]);
  for (const a of answers) {
    assert.equal(a.notice_version, NOTICE_VERSION);
    assert.equal(a.recorded_by, reception.actor.id);
    assert.ok(Math.abs(Date.now() - Date.parse(String(a.recorded_at))) < 60_000);
  }
  assert.equal(consentStatus(saved.data), "GIVEN");
});

test("without agreement nothing is saved, and a child needs a parent or guardian", async () => {
  const { owner } = await openClinic();
  const refused = [
    { ...adult, consent: agreed({ treatment: false }) },
    { ...adult, age: 9, consent: agreed() },
    { ...adult, age: 9, consent: agreed({ givenBy: "GUARDIAN" }) },
    { ...adult, age: null, consent: agreed() },
  ];
  for (const input of refused) {
    const res = await owner.repo.registerPatient(input, owner.actor);
    assert.equal(res.ok, false);
    assert.match(res.ok ? "" : res.code!, /^CONSENT_/);
  }
  assert.equal((await dataOf(owner)).patients.length, 0);
  const child = await owner.repo.registerPatient({ ...adult, age: 9, consent: agreed(guardian) }, owner.actor);
  assert.ok(child.ok, child.ok ? "" : child.error);
  assert.equal(child.data.consent?.guardianName, "Ramesh Test");
});

test("the database refuses the same things when the app is skipped", async () => {
  const { db, owner } = await openClinic();
  const saved = await owner.repo.registerPatient({ ...adult, consent: agreed() }, owner.actor);
  assert.ok(saved.ok);
  const { id, clinicId } = saved.data;
  const api = clientFor(db, "owner");
  const direct = await api.from("patients").insert({ clinic_id: clinicId, created_by: "owner", full_name: "No Consent", phone_e164: "+919000000009" });
  assert.match(direct.error?.message ?? "", /permission denied/);
  const flag = await api.from("patients").update({ whatsapp_consent: true }).eq("id", id);
  assert.match(flag.error?.message ?? "", /permission denied/);
  const forged = await api.from("patient_consents").insert({ clinic_id: clinicId, patient_id: id, purpose: "TREATMENT", granted: true });
  assert.match(forged.error?.message ?? "", /permission denied/);
  const args = { p_treatment: true, p_whatsapp: false, p_notice_version: NOTICE_VERSION, p_notice_language: "Hindi", p_given_by: "PATIENT", p_guardian_name: "", p_guardian_relation: "" };
  const child = await api.rpc("register_patient", {
    p_clinic_id: clinicId, p_full_name: "Child Test", p_phone_e164: "+919000000008", p_age: 9, p_sex: "Male",
    p_preferred_language: "Hindi", p_primary_specialty: "DERMATOLOGY", p_allergies: "", ...args,
  });
  assert.match(child.error?.message ?? "", /CONSENT_GUARDIAN_NEEDED/);
  // Another clinic can neither read nor change it.
  const stranger = clientFor(db, "stranger");
  assert.deepEqual((await stranger.from("patient_consents").select("*")).data, []);
  assert.match((await stranger.rpc("record_patient_consent", { p_patient_id: id, ...args })).error?.message ?? "", /not found/i);
  assert.match((await api.rpc("save_patient_consent", { p_patient_id: id, ...args })).error?.message ?? "", /permission denied/);
});

test("withdrawing keeps the history, stops WhatsApp, and is in the activity log", async () => {
  const { db, owner, staff: [followUp] } = await openClinic("FOLLOWUP_STAFF");
  const saved = await owner.repo.registerPatient({ ...adult, consent: agreed({ whatsapp: true }) }, owner.actor);
  assert.ok(saved.ok);
  const stopped = await followUp.repo.recordConsent(saved.data.id, agreed({ whatsapp: false }), followUp.actor);
  assert.ok(stopped.ok, stopped.ok ? "" : stopped.error);
  assert.equal(stopped.data.whatsappConsent, false);
  const all = await followUp.repo.recordConsent(saved.data.id, agreed({ treatment: false }), followUp.actor);
  assert.ok(all.ok);
  const data = await dataOf(owner);
  assert.equal((await answersFor(db, owner)).length, 6);
  assert.equal(consentStatus(all.data), "WITHDRAWN");
  assert.equal(data.auditLog.filter((a) => a.action === "patient.consent_recorded" && a.actorId === followUp.actor.id).length, 2);
});

test("an adult's agreement stops counting when the age is corrected to a child's", async () => {
  const { owner } = await openClinic();
  const saved = await owner.repo.registerPatient({ ...adult, consent: agreed() }, owner.actor);
  assert.ok(saved.ok);
  const fixed = await owner.repo.updatePatient(saved.data.id, { age: 12 }, owner.actor);
  assert.ok(fixed.ok, fixed.ok ? "" : fixed.error);
  assert.equal(consentStatus(fixed.data), "GUARDIAN_NEEDED");
});

test("status covers records from before consent was saved, and an older notice", () => {
  const consent = {
    granted: true, noticeVersion: "2020-01-01", givenBy: "PATIENT" as const, guardianName: "", guardianRelation: "",
    recordedByName: "X", recordedAt: "2026-12-29T00:00:00Z",
  };
  assert.equal(consentStatus({ age: 30, consent: null }), "MISSING");
  assert.equal(consentStatus({ age: 30, consent }), "OLD_NOTICE");
  assert.equal(consentProblem(agreed({ treatment: false, whatsapp: true }), 30)?.code, "CONSENT_NEEDED");
});

test("the signing time comes from the database, not from the device", async () => {
  const { db, staff: [doctor], owner } = await openClinic("DOCTOR");
  const saved = await owner.repo.registerPatient({ ...adult, consent: agreed() }, owner.actor);
  assert.ok(saved.ok);
  const { data, error } = await clientFor(db, doctor.actor.id).from("consultation_notes").insert({
    clinic_id: saved.data.clinicId, patient_id: saved.data.id, patient_name_snapshot: "Suresh Test", author_id: doctor.actor.id,
    signed_by: doctor.actor.id, specialty: "DERMATOLOGY", note_state: "APPROVED_LOCKED", chief_complaint: "Backdated note",
    working_diagnosis: "Rash", prescription: [], approved_at: "2020-01-01T00:00:00Z", content_hash: "x",
    follow_up_reason: "", follow_up_priority: "ROUTINE", author_name_snapshot: "", created_at: "2026-12-29T00:00:00Z", updated_at: "2026-12-29T00:00:00Z",
    id: crypto.randomUUID(),
  }).select("*").single();
  assert.equal(error, null);
  assert.ok(Math.abs(Date.now() - Date.parse(String((data as { approved_at: string }).approved_at))) < 60_000);
});

test("the activity log can't be backdated, signed as someone else, changed or cleared for a year", async () => {
  const { db, owner, staff: [reception] } = await openClinic("RECEPTIONIST");
  const { workspace } = await dataOf(owner);
  const api = clientFor(db, reception.actor.id);
  const sent = await api.from("audit_log").insert({
    clinic_id: workspace.clinicId, actor_id: reception.actor.id, actor_name: "Dr Someone Else", action: "test.entry",
    entity_type: "test", entity_id: "1", occurred_at: "2020-01-01T00:00:00Z", metadata: {}, id: 999999,
  });
  assert.equal(sent.error, null);
  const entry = (await dataOf(owner)).auditLog.find((a) => a.action === "test.entry");
  assert.equal(entry?.actorName, `Name of ${reception.actor.id}`);
  assert.ok(Math.abs(Date.now() - Date.parse(entry!.occurredAt)) < 60_000);
  assert.match((await clientFor(db, "owner").from("audit_log").update({ action: "x" }).eq("action", "test.entry")).error?.message ?? "", /permission denied/);
  // Even with full database rights.
  await assert.rejects(asDatabaseOwner(db, "update audit_log set action = 'x'"), /AUDIT_LOCKED/);
  await assert.rejects(asDatabaseOwner(db, "delete from audit_log"), /AUDIT_LOCKED/);
});

test("staff can't delete patients, bookings or follow-ups through the public key", async () => {
  const { db } = await openClinic();
  const { rows } = await asDatabaseOwner(db, `
    select t from unnest(array['clinics','doctors','patients','bookings','follow_up_tasks','audit_log','patient_consents']) t
    where has_table_privilege('authenticated', 'public.' || t, 'DELETE') or has_table_privilege('authenticated', 'public.' || t, 'TRUNCATE')`);
  assert.deepEqual(rows, []);
});

test("the phone demo follows the same consent rules", async () => {
  const repo = createSandboxRepository();
  const actor = { id: "a", name: "A", role: "RECEPTIONIST" as const };
  assert.equal((await repo.registerPatient({ ...adult, age: 9, consent: agreed() }, actor)).ok, false);
  const saved = await repo.registerPatient({ ...adult, consent: agreed({ whatsapp: true }) }, actor);
  assert.ok(saved.ok && saved.data.whatsappConsent);
  const off = await repo.recordConsent(saved.data.id, agreed({ treatment: false }), actor);
  assert.ok(off.ok && !off.data.whatsappConsent);
  assert.equal(consentStatus(off.data), "WITHDRAWN");
});

test("the notice is in English and Hindi, and nobody is asked to agree to what isn't built", () => {
  assert.equal(NOTICE.en.points.length, NOTICE.hi.points.length);
  assert.match(NOTICE.hi.title, /[\u0900-\u097F]/);
  assert.doesNotMatch(JSON.stringify(NOTICE.en), /\bAI\b|voice call|recorded call/i);
  for (const file of ["apps/web/src/components/ConsentFields.tsx", "apps/mobile/src/components/ConsentFields.tsx"]) {
    assert.match(fs.readFileSync(file, "utf8"), /NOTICE/, file);
  }
});
