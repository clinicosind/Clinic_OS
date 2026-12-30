import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { SANDBOX_NAMES } from "../apps/mobile/src/lib/session.ts";

const root = path.resolve(import.meta.dirname, "..");
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");
const landing = read("apps/web/app/landing.module.css");
const globals = read("apps/web/app/globals.css");

/** WCAG contrast between two #rrggbb colours. */
function contrast(a: string, b: string) {
  const light = (hex: string) => [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
const colour = (name: string) => {
  const found = landing.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))?.[1];
  assert.ok(found, `--${name} is missing`);
  return found;
};

test("example people have Indian names everywhere a visitor or staff member can see them", () => {
  const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "apps", "packages"], { cwd: root, encoding: "utf8" })
    .split("\n").filter((f) => /\.(tsx?|html)$/.test(f) && fs.existsSync(path.join(root, f)));
  assert.ok(files.length > 20);
  for (const file of files) assert.doesNotMatch(read(file), /\b(John|Michael|Jake|James|Robert|Peter)\b/, file);
  assert.deepEqual(Object.values(SANDBOX_NAMES).map((n) => n.replace(/^Dr /, "").split(" ")[0]),
    ["Akashdeep", "Dharmesh", "Anand", "Dhanpal"]);
});

test("public pages use the navy, mint and cream palette, and text stays readable on it", () => {
  assert.deepEqual([colour("navy"), colour("mint"), colour("cream"), colour("sun")], ["#101c33", "#54dac6", "#f4f1eb", "#ffe3a8"]);
  for (const [text, back] of [["#ffffff", "navy"], ["#c5d0e0", "navy"], ["#0c1628", "mint"]] as const)
    assert.ok(contrast(text, colour(back)) >= 4.5, `${text} on ${back}`);
  for (const text of ["ink", "soft", "link"])
    for (const back of ["cream", "white"]) assert.ok(contrast(colour(text), back === "white" ? "#ffffff" : colour(back)) >= 4.5, `${text} on ${back}`);
  assert.ok(contrast(colour("ink"), colour("sun")) >= 4.5);
  for (const old of ["#0b5f57", "#f8ddd5", "#ff7a52"]) assert.ok(!(landing + globals).includes(old), `${old} is the old palette`);
});

test("animations stop for people who ask for less motion, and anyone can pause them", () => {
  const start = landing.indexOf("@media (prefers-reduced-motion: no-preference)");
  assert.ok(start > 0);
  assert.doesNotMatch(landing.slice(0, start).replace(/@keyframes[^{]+\{/g, ""), /\banimation(-name)?:/, "every animation sits inside the motion check");
  assert.match(landing, /animation-play-state: paused/);
  assert.match(read("apps/web/src/components/DoctorScene.tsx"), /Pause animation/);
});

test("filter buttons wrap, so clinic screens don't scroll sideways on a phone", () => {
  assert.match(globals, /\.filter-row \{[^}]*flex-wrap: wrap/);
});

test("the site loads its own fonts, so every computer shows the same letters", () => {
  const layout = read("apps/web/app/layout.tsx");
  assert.match(layout, /Inter\(\{[^}]*latin-ext/s, "latin-ext holds the rupee sign");
  assert.match(layout, /Noto_Sans_Devanagari\(/);
  assert.match(globals, /--font-geist-sans: var\(--font-inter\)/);
});

test("movement in the clinic app stops for people who ask for less motion", () => {
  const block = globals.slice(globals.indexOf("/* Movement */"));
  assert.ok(block.length < globals.length, "the movement block exists");
  const start = block.indexOf("@media (prefers-reduced-motion: no-preference)");
  assert.ok(start > 0);
  assert.doesNotMatch(block.slice(0, start), /\banimation:/);
});

test("a rolling number is read out once, as its final value", () => {
  const source = read("apps/web/src/components/RollingNumber.tsx");
  assert.match(source, /aria-hidden="true"/);
  assert.match(source, /prefers-reduced-motion/);
});
