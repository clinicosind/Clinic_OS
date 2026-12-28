import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import test from "node:test";

import { addDaysToIstDate, buildIstIso, getIstDateKey } from "@saarthi/core/domain/ist-time";
import { ALL_STAFF_ROLES } from "@saarthi/core/domain/permissions";
import { createSandboxRepository } from "@saarthi/core/store/sandbox-repository";
import { buildMobileDemo } from "../apps/mobile/src/lib/demo.ts";
import { dialUrl, followUpPhone } from "../apps/mobile/src/lib/contact.ts";
import { installDigest } from "../apps/mobile/src/lib/digest.ts";
import { bookableSlots, bookingMinutes, currentDay } from "../apps/mobile/src/lib/slots.ts";
import { makeSandboxUser, parseSandboxUser } from "../apps/mobile/src/lib/session.ts";

/** Stands in for the phone's storage: it outlives a repository, as the disk outlives the app. */
function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}
const reception = { id: "u1", name: "Front desk", role: "RECEPTIONIST" as const };
const newPatient = {
  fullName: "John Miller", phoneE164: "98000 11111", age: 40, sex: "Male",
  preferredLanguage: "English" as const, primarySpecialty: "DERMATOLOGY" as const,
  allergies: "Penicillin", whatsappConsent: false,
};

test("work saved in the phone's storage is still there after the app is closed and reopened", async () => {
  const storage = memoryStorage();
  const open = () => createSandboxRepository({ storage, storageKey: "k", seed: buildMobileDemo });
  const saved = await open().registerPatient(newPatient, reception);
  assert.ok(saved.ok);
  const after = await open().loadAll();
  assert.ok(after.ok);
  assert.ok(after.data.patients.some((p) => p.id === saved.data.id));
});

test("unreadable stored data starts the demo again instead of crashing", async () => {
  for (const bad of ["{", "null", '{"workspace":{}}']) {
    const storage = memoryStorage();
    storage.setItem("k", bad);
    const all = await createSandboxRepository({ storage, storageKey: "k", seed: buildMobileDemo }).loadAll();
    assert.ok(all.ok && all.data.patients.length > 0, bad);
  }
});

test("the phone demo uses neutral names, links up, and has work waiting on every screen", () => {
  const demo = buildMobileDemo("Demo Clinic", "DOCTOR");
  assert.doesNotMatch(JSON.stringify(demo), /pranav|akash|meera/i);
  const patients = new Set(demo.patients.map((p) => p.id));
  const doctors = new Set(demo.doctors.map((d) => d.id));
  for (const item of [...demo.bookings, ...demo.followUps]) {
    assert.ok(patients.has(item.patientId!) && doctors.has(item.doctorId!), item.id);
  }
  assert.ok(demo.bookings.some((b) => b.state === "REVIEW_REQUESTED"));
  assert.ok(demo.bookings.some((b) => b.state === "CONFIRMED" && getIstDateKey(new Date(b.startsAt)) === getIstDateKey()));
  assert.ok(demo.followUps.length > 0);
  assert.equal(demo.workspace.role, "DOCTOR");
});

test("resetting the demo brings back the phone's own demo, not the website's", async () => {
  const repo = createSandboxRepository({ seed: buildMobileDemo });
  assert.doesNotMatch(JSON.stringify(repo.resetDemo()), /pranav|akash|meera/i);
});

test("a stored preview session is read back, and a damaged one means signed out", () => {
  for (const role of ALL_STAFF_ROLES) {
    const user = makeSandboxUser({ role, fullName: "  Dr Jake ", clinicName: "" });
    assert.equal(user.fullName, "Dr Jake");
    assert.ok(user.clinicName);
    assert.deepEqual(parseSandboxUser(JSON.stringify(user)), user);
  }
  for (const bad of [null, "", "{", "null", "{}", '{"id":"a","fullName":"b","requestedRole":"OWNER"}']) {
    assert.equal(parseSandboxUser(bad), null, String(bad));
  }
});

test("a note signed on a phone gets the same fingerprint as one signed in a browser", async () => {
  const phone: { crypto?: Crypto } = {};
  installDigest(phone, (data) => webcrypto.subtle.digest("SHA-256", data));
  const bytes = new TextEncoder().encode("Jake · नमस्ते");
  assert.deepEqual(
    Buffer.from(await phone.crypto!.subtle.digest("SHA-256", bytes)),
    Buffer.from(await webcrypto.subtle.digest("SHA-256", bytes)),
  );
  await assert.rejects(async () => phone.crypto!.subtle.digest("MD5", bytes));

  // A real implementation is left alone.
  const browser = { crypto: webcrypto as Crypto };
  installDigest(browser, () => Promise.reject(new Error("must not be used")));
  assert.equal(browser.crypto, webcrypto);
});

test("the phone only offers free times that have not passed yet", () => {
  const demo = buildMobileDemo();
  const today = getIstDateKey();
  const base = { doctor: demo.doctors[0], durationMinutes: 20, existingBookings: demo.bookings };
  const at = (time: string) => new Date(buildIstIso(today, time));
  const times = (now: Date, dateKey = today) => bookableSlots({ ...base, dateKey }, now).map((s) => s.hhmm);

  const morning = times(at("08:00"));
  assert.equal(morning[0], "09:00");
  assert.ok(!morning.includes("10:00") && !morning.includes("17:40"), "taken times are hidden");
  assert.equal(times(at("15:05"))[0], "15:20");
  assert.deepEqual(times(at("21:00")), []);
  assert.equal(times(at("21:00"), addDaysToIstDate(today, 1))[0], "09:00");
  assert.deepEqual(times(at("08:00"), addDaysToIstDate(today, -1)), []);
  assert.deepEqual(bookableSlots({ ...base, doctor: demo.doctors[2], dateKey: today }, at("08:00")), [], "on leave");
});

test("moving a booking keeps its length", () => {
  assert.equal(bookingMinutes({ startsAt: "2026-12-28T10:00:00+05:30", endsAt: "2026-12-28T10:45:00+05:30" }), 45);
  assert.equal(bookingMinutes({ startsAt: "2026-12-28T04:30:00Z", endsAt: "2026-12-28T10:20:00+05:30" }), 20);
});

test("an app left open overnight shows the new day, not yesterday", () => {
  const now = new Date(buildIstIso("2026-12-29", "00:05"));
  assert.equal(currentDay("2026-12-28", now), "2026-12-29");
  assert.equal(currentDay("2026-12-29", now), "2026-12-29");
  assert.equal(currentDay("2026-12-31", now), "2026-12-31");
});

test("a follow-up saved without a number can still be called on the patient's own", () => {
  const { followUps: [task], patients } = buildMobileDemo();
  assert.equal(followUpPhone({ ...task, patientPhone: "" }, patients), patients.find((p) => p.id === task.patientId)!.phoneE164);
  assert.equal(followUpPhone({ ...task, patientPhone: "+919800000999" }, patients), "+919800000999");
  assert.equal(followUpPhone({ ...task, patientId: null, patientPhone: "" }, patients), "");
});

test("example numbers in the sandbox are never dialled", () => {
  assert.equal(dialUrl("+919800000101", "sandbox"), null);
  assert.equal(dialUrl("+919800000101", "supabase"), "tel:+919800000101");
});
