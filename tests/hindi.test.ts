import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const src = path.resolve(import.meta.dirname, "../apps/web/src");
const views = path.join(src, "components", "views");
const i18n = fs.readFileSync(path.join(src, "lib", "i18n.tsx"), "utf8");
const hasHindi = (text: string) => i18n.includes(`"${text}":`);
const screens = [
  ...fs.readdirSync(views).map((file) => path.join(views, file)),
  path.join(src, "..", "app", "app", "page.tsx"),
];

test("every text marked for translation has Hindi", () => {
  const missing = new Set<string>();
  for (const file of screens) {
    const code = fs.readFileSync(file, "utf8");
    for (const [, text] of code.matchAll(/<T>([^<{]+)<\/T>/g)) if (!hasHindi(text)) missing.add(text);
    for (const [, text] of code.matchAll(/\bt\("([^"]+)"\)/g)) if (!hasHindi(text)) missing.add(text);
  }
  assert.deepEqual([...missing], []);
});

test("the dashboard has no text that stays in English", () => {
  const code = fs.readFileSync(path.join(views, "CommandCentreView.tsx"), "utf8");
  const bare = [...code.matchAll(/>([^<>{}=;]*[A-Za-z]{3}[^<>{}=;]*)<(?!\/T>)/g)].map(([, text]) => text.trim());
  assert.deepEqual(bare, []);
  for (const text of ["Appointments today", "Pending approvals", "+ New booking", "Confirmed", "Checked in", "Needs approval", "On time"]) {
    assert.ok(hasHindi(text), text);
  }
  assert.doesNotMatch(code, /label="|note="/, "card labels go through t()");
});
