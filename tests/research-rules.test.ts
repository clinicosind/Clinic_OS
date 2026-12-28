// The rules for research papers: reading lengths, which licences may be used, and the check that a
// shorter version contains no number or dose the paper doesn't. All text here is made up.
import assert from "node:assert/strict";
import test from "node:test";

import {
  blocksWordCount, completeMinutes, isReusableLicence, lengthsFor, lengthProblem, nearestPlace,
  numberProblems, paperIdentifier, percentRead, searchPapers, type ResearchBlock,
} from "@saarthi/core/domain/research";

const p = (text: string): ResearchBlock => ({ kind: "paragraph", text });
const problems = (version: string, paper: string) => numberProblems([p(version)], [p(paper)]);

test("a length is offered only when it really is shorter than the paper", () => {
  assert.deepEqual(lengthsFor(10_000), [5, 10, 15, 20, 30]);
  assert.deepEqual(lengthsFor(3_600), [5, 10]);
  assert.deepEqual(lengthsFor(5_000), [5, 10, 15, 20]);
  assert.deepEqual(lengthsFor(900), []);
  assert.equal(completeMinutes(3_600), 18);
  assert.equal(completeMinutes(10), 1);
});

test("a version must be within 15% of its reading time", () => {
  const words = (n: number) => [p(Array(n).fill("word").join(" "))];
  assert.equal(blocksWordCount(words(1000)), 1000);
  assert.equal(lengthProblem(words(1000), 5), null);
  assert.equal(lengthProblem(words(1150), 5), null);
  assert.match(lengthProblem(words(1151), 5) ?? "", /1151 words.*850 to 1150/);
  assert.match(lengthProblem(words(849), 5) ?? "", /849/);
});

test("words in tables count towards the length", () => {
  assert.equal(blocksWordCount([{ kind: "table", text: "Doses given", rows: [["Drug", "Dose"], ["Test drug", "5 mg"]] }]), 8);
});

test("a number that is not in the paper is caught", () => {
  assert.deepEqual(problems("Of 120 people, 45% improved.", "We enrolled 120 people; 45% improved."), []);
  assert.deepEqual(problems("Of 210 people, 45% improved.", "We enrolled 120 people; 45% improved."), ["210"]);
  assert.deepEqual(problems("P = 0.03", "P = 0.003"), ["0.03"]);
});

test("the same number written another way is not a mistake", () => {
  assert.deepEqual(problems("1200 people, 45% and 0.5", "1,200 people, 45.0% and .5"), []);
  assert.deepEqual(problems("12000 people", "12 000 people"), []);
  assert.deepEqual(problems("0.82", "0·82"), []);
  assert.deepEqual(problems("12 weeks, 3 groups", "twelve weeks in three groups"), []);
  assert.deepEqual(problems("5 to 10 days", "5–10 days"), []);
  assert.deepEqual(numberProblems([p("40 patients")], [{ kind: "table", text: "", rows: [["n", "40"]] }]), []);
});

test("the right number with the wrong unit is caught, because it changes the dose", () => {
  assert.deepEqual(problems("The dose was 5 g daily.", "The dose was 5 mg daily."), ["5 g"]);
  assert.deepEqual(problems("The dose was 5 mg daily.", "The dose was 5mg/day."), []);
  assert.deepEqual(problems("250 mcg", "250 µg"), []);
  assert.deepEqual(problems("Doses of 10 mg and 20 mg.", "Doses of 10, 20 and 40 mg."), []);
  assert.deepEqual(problems("45 mg", "45% improved"), ["45 mg"]);
});

test("only licences that allow shortened versions and commercial use pass", () => {
  assert.ok(isReusableLicence("CC BY", "https://creativecommons.org/licenses/by/4.0/"));
  assert.ok(isReusableLicence("CC0", "https://creativecommons.org/publicdomain/zero/1.0/"));
  for (const [code, link] of [
    ["CC BY-ND", "https://creativecommons.org/licenses/by-nd/4.0/"],
    ["CC BY-NC", "https://creativecommons.org/licenses/by-nc/4.0/"],
    ["CC BY-SA", "https://creativecommons.org/licenses/by-sa/4.0/"],
    // The two sources disagree, so neither is trusted.
    ["CC BY", "https://creativecommons.org/licenses/by-nc/4.0/"],
    ["CC BY", ""],
    ["CC BY", "https://creativecommons.org.example.com/licenses/by/4.0/"],
    [null, "https://creativecommons.org/licenses/by/4.0/"],
  ] as const) assert.equal(isReusableLicence(code, link), false, `${code} ${link}`);
});

test("a request can be a PMC number, a DOI, a PubMed link or a title", () => {
  assert.deepEqual(paperIdentifier("https://pmc.ncbi.nlm.nih.gov/articles/PMC123456/"), { kind: "pmcid", value: "PMC123456" });
  assert.deepEqual(paperIdentifier("https://doi.org/10.1000/abc.def-1"), { kind: "doi", value: "10.1000/abc.def-1" });
  assert.deepEqual(paperIdentifier("https://pubmed.ncbi.nlm.nih.gov/12345678/"), { kind: "pmid", value: "12345678" });
  assert.deepEqual(paperIdentifier("Isotretinoin for acne"), { kind: "title", value: "Isotretinoin for acne" });
});

test("the reading place turns into a percentage and never points past the text", () => {
  assert.equal(percentRead(0, 20), 0);
  assert.equal(percentRead(10, 20), 53);
  assert.equal(percentRead(18, 20), 95);
  assert.equal(percentRead(19, 20), 100);
  assert.equal(percentRead(0, 1), 100);
  assert.equal(nearestPlace(50, 20), 19);
  assert.equal(nearestPlace(-1, 20), 0);
});

test("search looks at title, authors and journal, in any word order", () => {
  const papers = [
    { title: "Made-up acne trial", authors: "Suresh Example", journal: "Skin Tests", specialty: "DERMATOLOGY" as const },
    { title: "Made-up fracture study", authors: "Mahesh Example", journal: "Bone Tests", specialty: "ORTHOPAEDICS" as const },
  ];
  const titles = (q: string, s?: "DERMATOLOGY" | "ORTHOPAEDICS") => searchPapers(papers, q, s ?? null).map((x) => x.title);
  assert.deepEqual(titles("trial ACNE"), ["Made-up acne trial"]);
  assert.deepEqual(titles("example bone"), ["Made-up fracture study"]);
  assert.equal(titles("").length, 2);
  assert.deepEqual(titles("", "ORTHOPAEDICS"), ["Made-up fracture study"]);
  assert.deepEqual(titles("nothing like this"), []);
});
