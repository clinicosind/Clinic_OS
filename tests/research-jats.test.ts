// Reading a paper's XML. A slip here would put wrong numbers in front of a doctor, so these cases
// are the ones where that could happen. The paper is made up.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { parsePaper, parseXml } from "../scripts/research/jats.ts";

const paper = parsePaper(fs.readFileSync(path.join(import.meta.dirname, "fixtures/made-up-paper.xml"), "utf8"));
const text = paper.blocks.map((b) => b.text).join("\n");

test("details and licence are read", () => {
  assert.equal(paper.title, "MADE-UP TEST PAPER: test cream for a test rash");
  assert.equal(paper.authors, "Suresh Example, Mahesh Example");
  assert.deepEqual([paper.journal, paper.year, paper.articleType], ["Journal of Made-up Tests", 2026, "research-article"]);
  assert.equal(paper.licenceLink, "https://creativecommons.org/licenses/by/4.0/");
});

test("reference marks go, and powers keep their mark", () => {
  assert.match(text, /The rash is common\. It affects 5\.2% of people\./);
  assert.match(text, /10\^6 cells/);
  assert.match(text, /p < 0\.05 & n = 120/);
  assert.doesNotMatch(text, /5\.212|106 cells/);
});

test("tables keep their columns when a cell spans several", () => {
  const table = paper.blocks.find((b) => b.kind === "table");
  assert.equal(table?.text, "Table 1. Results");
  assert.deepEqual(table?.rows, [
    ["Group", "Improved", "Improved"],
    ["Group", "Week 4", "Week 12"],
    ["Test cream", "30%", "45%"],
    ["Plain cream", "10%", "20%"],
  ]);
});

test("formulas and figures point to the original instead of being guessed", () => {
  assert.match(text, /\[formula: see the original paper\]/);
  assert.match(text, /Figure 1\. The made-up rash\. \(See the figure in the original paper\.\)/);
});

test("the order is kept, references are left out, and conflicts of interest are kept", () => {
  assert.deepEqual(paper.blocks.filter((b) => b.kind === "heading").map((b) => b.text),
    ["Abstract", "Introduction", "Methods", "Results", "Funding and conflicts of interest"]);
  assert.deepEqual(paper.blocks.filter((b) => b.kind === "bullet").map((b) => b.text), ["Test cream 5 mg daily", "Plain cream"]);
  assert.match(text, /made up by the maker of the test cream/);
  assert.doesNotMatch(text, /Someone Else/);
});

test("broken XML stops instead of losing text", () => {
  for (const bad of ["<a><b></a>", "<a>", "<a>1 < 2</a>"]) assert.throws(() => parseXml(bad), /could not be read/, bad);
});
