import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

import { parseWaitlistEntry } from "@saarthi/core/domain/waitlist";

const root = path.resolve(import.meta.dirname, "..");
const valid = {
  name: " Dr Suresh ", phone: "98765 43210", email: "Suresh@Example.com ",
  region: "Pune, Maharashtra", pinCode: "411001", contactTime: "WORKING_HOURS",
};
const row = {
  name: "Dr Suresh", phone: "+919876543210", email: "suresh@example.com",
  region: "Pune, Maharashtra", pin_code: "411001", contact_time: "WORKING_HOURS",
};

test("a valid waiting list entry is cleaned up for saving", () => {
  assert.deepEqual(parseWaitlistEntry({ ...valid, role: "ADMINISTRATOR" }), { ok: true, row });
});

test("each bad waiting list field is refused and named", () => {
  const bad: [string, unknown][] = [
    ["name", " "], ["name", "x".repeat(101)], ["phone", "12345"], ["email", "suresh@"], ["region", ""],
    ["pinCode", "011001"], ["pinCode", "4110"], ["contactTime", "MIDNIGHT"], ["name", { a: 1 }],
  ];
  for (const [field, value] of bad) {
    const res = parseWaitlistEntry({ ...valid, [field]: value });
    assert.ok(!res.ok, `${field}=${JSON.stringify(value)}`);
    assert.equal(res.field, field);
  }
  for (const junk of [null, "text", 5, []]) assert.equal(parseWaitlistEntry(junk).ok, false);
});

test("visitors can join the waiting list but nobody can read or change it through the public key", async () => {
  const db = new PGlite();
  // Supabase gives these roles every right on new tables by default, so the migration must take them away.
  await db.exec(`create role anon; create role authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;`);
  const dir = path.join(root, "supabase", "migrations");
  const file = fs.readdirSync(dir).find((f) => f.endsWith("_waitlist.sql"));
  assert.ok(file);
  await db.exec(fs.readFileSync(path.join(dir, file), "utf8"));

  const insert = (values: Record<string, unknown>) => {
    const keys = Object.keys(values);
    return db.query(
      `insert into waitlist_signups(${keys}) values (${keys.map((_, i) => `$${i + 1}`)})`,
      Object.values(values),
    );
  };
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`set role ${role}`);
    await insert(row);
    for (const sql of [
      "select * from waitlist_signups", "update waitlist_signups set name = 'x'",
      "delete from waitlist_signups", "truncate waitlist_signups",
    ]) {
      await assert.rejects(db.query(sql), /permission denied/, `${role}: ${sql}`);
    }
    // The public key can skip our server, so the table checks the values itself.
    await assert.rejects(insert({ ...row, pin_code: "abc" }), /check constraint/);
    await assert.rejects(insert({ ...row, name: "x".repeat(5000) }), /check constraint/);
    await assert.rejects(insert({ ...row, created_at: "2000-01-01" }), /permission denied/);
  }
  await db.exec("reset role");
  assert.equal((await db.query("select 1 from waitlist_signups")).rows.length, 2);
});

test("the landing page is the home page and signing in leads to the clinic app", () => {
  const read = (...p: string[]) => fs.readFileSync(path.join(root, "apps", "web", ...p), "utf8");
  assert.match(read("app", "page.tsx"), /href="\/app"/);
  assert.match(read("app", "app", "page.tsx"), /AuthGate/);
  const clerk = read("src", "components", "AppClerkProvider.tsx");
  assert.match(clerk, /signInFallbackRedirectUrl="\/app"/);
  assert.match(clerk, /signUpFallbackRedirectUrl="\/app"/);
});

test("the home page video has captions, waits for a press and is not stored in git", () => {
  const web = path.join(root, "apps", "web");
  const page = fs.readFileSync(path.join(web, "app", "page.tsx"), "utf8");
  const tag = page.match(/<video[\s\S]*?<\/video>/)?.[0] ?? "";
  assert.match(tag, /controls/);
  assert.match(tag, /preload="none"/, "nothing is fetched from Supabase before a visitor presses play");
  assert.doesNotMatch(tag, /autoPlay/);
  assert.match(tag, /<track[^>]*kind="captions"[^>]*src="\/intro-captions\.vtt"/);
  assert.ok(fs.existsSync(path.join(web, "public", "intro-poster.jpg")));

  const times = [...fs.readFileSync(path.join(web, "public", "intro-captions.vtt"), "utf8")
    .matchAll(/00:(\d\d):(\d\d\.\d{3}) --> 00:(\d\d):(\d\d\.\d{3})/g)]
    .map((m) => [Number(m[1]) * 60 + Number(m[2]), Number(m[3]) * 60 + Number(m[4])]);
  assert.equal(times.length, 13);
  times.forEach(([from, to], i) => {
    assert.ok(from < to && to <= 86.4);
    if (i) assert.ok(from >= times[i - 1][1], "captions don't overlap");
  });
});
