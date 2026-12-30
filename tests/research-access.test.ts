// Research papers in the real database: who can read, who can approve an AI version, and whose
// reading place is whose. Papers here are made up and say so.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import type { PGlite } from "@electric-sql/pglite";

import { canReadResearch } from "@saarthi/core/domain/permissions";
import { createResearchRepository } from "@saarthi/core/store/research-repository";
import { clientFor, openClinic } from "./helpers/clinic-db.ts";

const PAPER = "00000000-0000-4000-8000-000000000001";
const blocks = (n: number) => JSON.stringify(Array.from({ length: n }, (_, i) => ({ kind: "paragraph", text: `Made-up paragraph ${i}.` })));
const root = path.resolve(import.meta.dirname, "..");

/** What the batch job does with the secret key: it writes past the access rules. */
async function asBatchJob(db: PGlite, sql: string, params: unknown[] = []) {
  await db.exec("reset role");
  try { return (await db.query<Record<string, string>>(sql, params)).rows; } finally { await db.exec("set role authenticated"); }
}

async function library(db: PGlite) {
  await asBatchJob(db, `insert into research_papers (id, pmcid, title, authors, journal, published_year, specialty, license_code, license_url, source_url, blocks, word_count)
    values ($1, 'PMC1', 'Made-up test paper', 'Suresh Example', 'Test Journal', 2026, 'DERMATOLOGY', 'CC BY',
      'https://creativecommons.org/licenses/by/4.0/', 'https://example.com/PMC1', $2::jsonb, 5000)`, [PAPER, blocks(20)]);
  const [five] = await asBatchJob(db, `insert into research_versions (paper_id, minutes, blocks, word_count, model, prompt_version)
    values ($1, 5, $2::jsonb, 1000, 'test-model', '1') returning id`, [PAPER, blocks(6)]);
  return five.id;
}
const addReviewer = (db: PGlite, id: string) => asBatchJob(db, "insert into research_reviewers (user_id) values ($1)", [id]);
const repoFor = (db: PGlite, id: string) => createResearchRepository(clientFor(db, id));
async function ok<T>(p: Promise<{ ok: true; data: T } | { ok: false; error: string }>): Promise<T> {
  const r = await p;
  assert.ok(r.ok, r.ok ? "" : r.error);
  return r.data;
}

test("clinic staff can read while it is being built; people without a clinic can't", async () => {
  const { db } = await openClinic("RECEPTIONIST", "DOCTOR");
  await library(db);
  for (const id of ["receptionist", "doctor", "owner"]) assert.equal((await ok(repoFor(db, id).loadLibrary())).papers.length, 1, id);
  assert.equal((await ok(repoFor(db, "stranger").loadLibrary())).papers.length, 0);
  assert.equal((await repoFor(db, "stranger").open(PAPER, 0)).ok, false);
  assert.equal((await repoFor(db, "stranger").requestPaper("A paper about acne")).ok, false);
});

test("the prepared doctors-only change shuts out everyone else in the database, and matches the app's rule", async () => {
  const { db, owner } = await openClinic("RECEPTIONIST", "DOCTOR", "ADMINISTRATOR", "FOLLOWUP_STAFF");
  const five = await library(db);
  await addReviewer(db, "doctor");
  await ok(repoFor(db, "doctor").review(five, true, ""));
  await ok(repoFor(db, "receptionist").savePlace(PAPER, 5, 2));
  await asBatchJob(db, "select 1");
  await db.exec("reset role");
  await db.exec(fs.readFileSync(path.join(root, "supabase/later/research_doctors_only.sql"), "utf8"));
  await db.exec("set role authenticated");

  const sees = async (id: string) => (await ok(repoFor(db, id).loadLibrary())).papers.length;
  for (const id of ["receptionist", "administrator", "followup_staff", "owner"]) {
    assert.equal(await sees(id), 0, id);
    assert.equal((await clientFor(db, id).from("research_versions").select("*")).data?.length, 0, id);
    assert.equal((await clientFor(db, id).from("research_positions").select("*")).data?.length, 0, id);
    assert.equal((await repoFor(db, id).requestPaper("A paper about acne")).ok, false, id);
  }
  assert.equal(await sees("doctor"), 1);
  await ok(owner.repo.setOwnerIsDoctor(true, owner.actor));
  assert.equal(await sees("owner"), 1);

  for (const role of ["RECEPTIONIST", "ADMINISTRATOR", "FOLLOWUP_STAFF"] as const) {
    assert.equal(canReadResearch({ role }, true), false);
    assert.equal(canReadResearch({ role }, false), true);
  }
  assert.equal(canReadResearch({ role: "DOCTOR" }, true), true);
  assert.equal(canReadResearch({ role: "ADMINISTRATOR", isOwner: true, isDoctor: true }, true), true);
});

test("an AI version stays hidden until a listed doctor approves it", async () => {
  const { db } = await openClinic("RECEPTIONIST", "DOCTOR");
  const five = await library(db);
  const minutes = async (id: string) => (await ok(repoFor(db, id).loadLibrary())).papers[0].versions.map((v) => v.minutes);

  assert.deepEqual(await minutes("doctor"), []);
  assert.equal((await repoFor(db, "doctor").open(PAPER, 5)).ok, false);
  // Being a doctor is not enough, because anyone can open a clinic and say they are one.
  assert.equal((await repoFor(db, "doctor").review(five, true, "")).ok, false);
  // Being listed is not enough either.
  await addReviewer(db, "receptionist");
  assert.equal((await repoFor(db, "receptionist").review(five, true, "")).ok, false);
  assert.equal((await ok(repoFor(db, "receptionist").loadLibrary())).isReviewer, false);

  await addReviewer(db, "doctor");
  const waiting = await ok(repoFor(db, "doctor").waitingForReview());
  assert.deepEqual(waiting.map((v) => [v.id, v.minutes, v.paperTitle, v.blocks.length]), [[five, 5, "Made-up test paper", 6]]);
  assert.equal((await repoFor(db, "doctor").review(five, false, " ")).ok, false, "turning one down needs a reason");
  await ok(repoFor(db, "doctor").review(five, true, ""));
  assert.deepEqual(await minutes("receptionist"), [5]);
  const opened = await ok(repoFor(db, "receptionist").open(PAPER, 5));
  assert.equal(opened.reviewedByName, "Name of doctor");
  assert.equal(opened.blocks.length, 6);

  // A mistake found later can be taken down.
  assert.equal(opened.versionId, five);
  await ok(repoFor(db, "doctor").review(five, false, "The dose is wrong"));
  assert.deepEqual(await minutes("receptionist"), []);
});

test("nobody can write papers, versions, reviewers or request outcomes directly", async () => {
  const { db } = await openClinic("DOCTOR");
  const five = await library(db);
  await addReviewer(db, "doctor");
  const c = clientFor(db, "doctor");
  const tries = {
    paper: await c.from("research_papers").update({ title: "x" } as never).eq("id", PAPER),
    version: await c.from("research_versions").update({ review_state: "APPROVED" } as never).eq("id", five),
    reviewer: await c.from("research_reviewers").insert({ user_id: "owner" } as never),
    reviewers: await c.from("research_reviewers").select("*"),
    request: await c.from("research_requests").insert({ requested_by: "owner", query: "for someone else" } as never),
  };
  for (const [name, reply] of Object.entries(tries)) assert.match(reply.error?.message ?? "allowed", /permission denied/, name);
});

test("a reading place is kept per person and per length, and only the owner of it sees it", async () => {
  const { db } = await openClinic("RECEPTIONIST", "DOCTOR");
  const five = await library(db);
  await addReviewer(db, "doctor");
  await ok(repoFor(db, "doctor").review(five, true, ""));
  const doctor = repoFor(db, "doctor");
  assert.equal((await ok(doctor.open(PAPER, 5))).place, 0);
  await ok(doctor.savePlace(PAPER, 5, 2));
  await ok(doctor.savePlace(PAPER, 5, 4));
  await ok(doctor.savePlace(PAPER, 0, 11));
  assert.equal((await ok(doctor.open(PAPER, 5))).place, 4);
  assert.equal((await ok(doctor.open(PAPER, 0))).place, 11);
  assert.deepEqual((await ok(doctor.loadLibrary())).papers[0].places.map((p) => [p.minutes, p.block, p.blocks]).sort(), [[0, 11, 20], [5, 4, 6]]);
  assert.equal((await ok(repoFor(db, "receptionist").open(PAPER, 5))).place, 0);
  assert.equal((await clientFor(db, "receptionist").from("research_positions").select("*")).data?.length, 0);
  assert.equal((await doctor.savePlace(PAPER, 5, 6)).ok, false, "past the end");
  assert.equal((await doctor.savePlace(PAPER, 10, 0)).ok, false, "a length that does not exist");

  // A version made again has different paragraphs, so the old place goes with the old version.
  await asBatchJob(db, "delete from research_versions where id = $1", [five]);
  assert.deepEqual((await ok(doctor.loadLibrary())).papers[0].places.map((p) => p.minutes), [0]);
});

test("asking for a paper: private to the person, no duplicates, and limited", async () => {
  const { db } = await openClinic("RECEPTIONIST", "DOCTOR");
  const doctor = repoFor(db, "doctor");
  const first = await ok(doctor.requestPaper("  Isotretinoin   for acne "));
  assert.equal(first.query, "Isotretinoin for acne");
  assert.equal(first.state, "WAITING");
  assert.equal((await ok(doctor.requestPaper("isotretinoin for ACNE"))).id, first.id);
  assert.equal((await doctor.requestPaper("x")).ok, false);
  assert.deepEqual((await ok(repoFor(db, "receptionist").loadLibrary())).requests, []);
  for (let i = 0; i < 19; i++) await ok(doctor.requestPaper(`Made-up request number ${i}`));
  const over = await doctor.requestPaper("One more made-up request");
  assert.ok(!over.ok && /20/.test(over.error));
});

test("a withdrawn paper disappears, and only reusable licences can be stored at all", async () => {
  const { db } = await openClinic("DOCTOR");
  const five = await library(db);
  await addReviewer(db, "doctor");
  await ok(repoFor(db, "doctor").review(five, true, ""));
  await asBatchJob(db, "update research_papers set withdrawn_at = now(), withdrawn_reason = 'Retracted' where id = $1", [PAPER]);
  assert.equal((await ok(repoFor(db, "doctor").loadLibrary())).papers.length, 0);
  assert.equal((await repoFor(db, "doctor").open(PAPER, 5)).ok, false);
  assert.equal((await repoFor(db, "doctor").open(PAPER, 0)).ok, false);
  await assert.rejects(asBatchJob(db, "update research_papers set license_code = 'CC BY-ND'"), /check constraint/);
});

test("before the migration runs, the app says so in plain words", async () => {
  const { db } = await openClinic("DOCTOR");
  await asBatchJob(db, "drop table research_papers cascade");
  const res = await repoFor(db, "doctor").loadLibrary();
  assert.ok(!res.ok && /set up yet/.test(res.error));
});
