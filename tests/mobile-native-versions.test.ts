import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const modules = path.resolve(import.meta.dirname, "..", "node_modules");
const read = (...p: string[]) => JSON.parse(fs.readFileSync(path.join(modules, ...p), "utf8"));

// npm installs missing peer packages at their newest version, which can break the Android build
// even though the app never uses them directly.
test("every installed native package is the version this Expo release is built against", () => {
  const wanted: Record<string, string> = read("expo", "bundledNativeModules.json");
  const wrong = Object.entries(wanted)
    .filter(([name]) => fs.existsSync(path.join(modules, name, "package.json")))
    .filter(([name]) => fs.existsSync(path.join(modules, name, "android")))
    .map(([name, range]) => ({ name, range, installed: read(name, "package.json").version as string }))
    .filter(({ range, installed }) => {
      const minor = (v: string) => v.replace(/^[~^]/, "").split(".").slice(0, 2).join(".");
      return minor(range) !== minor(installed);
    });
  assert.deepEqual(wrong, []);
});
