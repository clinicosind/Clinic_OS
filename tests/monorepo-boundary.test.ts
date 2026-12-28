import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "..");

function sources(dir: string): { file: string; text: string }[] {
  return fs
    .readdirSync(path.join(root, dir), { recursive: true, encoding: "utf8" })
    .filter((f) => /\.(ts|tsx|json)$/.test(f) && !/node_modules|\.next|\.expo/.test(f))
    .map((f) => ({ file: path.join(dir, f), text: fs.readFileSync(path.join(root, dir, f), "utf8") }));
}

test("the shared package works without a browser, Next.js, React or app-specific settings", () => {
  const files = sources("packages/core/src");
  assert.ok(files.length >= 10);
  for (const { file, text } of files) {
    assert.doesNotMatch(text, /from ["'](react|next|expo|@clerk|react-native)/, file);
    assert.doesNotMatch(text, /process\.env/, file);
    assert.doesNotMatch(text, /window\.|localStorage/, file);
  }
});

test("each front end uses the shared rules and neither imports the other", () => {
  for (const [app, other] of [["apps/web", "apps/mobile"], ["apps/mobile", "apps/web"]]) {
    const files = sources(app);
    assert.ok(files.some(({ text }) => text.includes("@saarthi/core/domain/permissions")), app);
    for (const { file, text } of files) {
      if (/\.tsx?$/.test(file)) assert.ok(!text.includes(other), `${file} reaches into ${other}`);
    }
  }
});

test("the web app keeps no second copy of the shared rules", () => {
  for (const gone of ["src/lib/domain", "src/lib/types.ts", "src/lib/store/sandbox-repository.ts"]) {
    assert.equal(fs.existsSync(path.join(root, "apps/web", gone)), false, gone);
  }
});

test("the phone app never mentions a secret key and its example settings are blank", () => {
  for (const { file, text } of sources("apps/mobile")) {
    assert.doesNotMatch(text, /CLERK_SECRET|sk_(test|live)_|sb_secret_|service_role/i, file);
  }
  const example = fs.readFileSync(path.join(root, "apps/mobile/.env.example"), "utf8");
  const lines = example.split("\n").filter((l) => l && !l.startsWith("#"));
  assert.deepEqual(lines, [
    "EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=",
    "EXPO_PUBLIC_SUPABASE_URL=",
    "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=",
  ]);
});
