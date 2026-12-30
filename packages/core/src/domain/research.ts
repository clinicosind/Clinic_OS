import type { Specialty } from "../types.ts";

/** One piece of a paper. A reading place is the number of one of these, so it fits any screen size. */
export type ResearchBlock = {
  kind: "heading" | "paragraph" | "bullet" | "caption" | "table";
  text: string;
  /** Tables only. The first row is the header. */
  rows?: string[][];
};

/** Careful reading of technical English. */
export const WORDS_PER_MINUTE = 200;
export const READING_MINUTES = [5, 10, 15, 20, 30] as const;
export type ReadingMinutes = (typeof READING_MINUTES)[number];
/** Stands for the complete paper wherever a number of minutes is expected. */
export const COMPLETE = 0;

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const plainText = (blocks: ResearchBlock[]) =>
  blocks.map((b) => [b.text, ...(b.rows ?? []).map((row) => row.join(" ; "))].join("\n")).join("\n");

export function blocksWordCount(blocks: ResearchBlock[]): number {
  return blocks.reduce((sum, b) => sum + words(b.text) + (b.rows ?? []).flat().reduce((n, cell) => n + words(cell), 0), 0);
}

/** Lengths worth offering: at most 80% of the paper, so a short paper is never padded. */
export function lengthsFor(paperWords: number): ReadingMinutes[] {
  return READING_MINUTES.filter((minutes) => minutes * WORDS_PER_MINUTE <= paperWords * 0.8);
}

export function completeMinutes(paperWords: number): number {
  return Math.max(1, Math.ceil(paperWords / WORDS_PER_MINUTE));
}

export function lengthRange(minutes: number): { least: number; most: number } {
  const target = minutes * WORDS_PER_MINUTE;
  return { least: Math.round(target * 0.85), most: Math.round(target * 1.15) };
}

/** Null when the version really takes about this long to read. */
export function lengthProblem(blocks: ResearchBlock[], minutes: number): string | null {
  const count = blocksWordCount(blocks);
  const { least, most } = lengthRange(minutes);
  return count >= least && count <= most ? null : `It has ${count} words; a ${minutes} minute version needs ${least} to ${most}.`;
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
  thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100,
};
// Units where a mix-up changes a dose or a result.
const UNITS = /^\s?(%|mcg|µg|μg|ug|mg|kg|g|ml|dl|l|iu|mmol|mm|cm|gy|j)(?![a-z])/i;
const sameUnit = (unit: string) => (/^(µg|μg|ug)$/i.test(unit) ? "mcg" : unit.toLowerCase());

function numbersIn(text: string): { value: number; unit: string | null; shown: string }[] {
  const tidy = text
    .replace(/(\d)·(\d)/g, "$1.$2")
    .replace(/(\d),(?=\d{3}(?!\d))/g, "$1")
    .replace(/(?<![\d.])(\d{1,3})((?:[\u00a0\u2009\u202f ]\d{3})+)(?![\d.])/g, (_, a: string, b: string) => a + b.replace(/\D/g, ""));
  return [...tidy.matchAll(/\d+(?:\.\d+)?|(?<![\d.])\.\d+/g)].map((m) => {
    const unit = tidy.slice(m.index + m[0].length).match(UNITS)?.[1];
    return { value: Number(m[0]), unit: unit ? sameUnit(unit) : null, shown: unit ? `${m[0]}${unit === "%" ? "" : " "}${unit}` : m[0] };
  });
}

/** Every number in the version that the paper doesn't have, or has only with a different unit. */
export function numberProblems(version: ResearchBlock[], paper: ResearchBlock[]): string[] {
  const source = plainText(paper);
  const known = new Map<number, Set<string | null>>();
  const add = (value: number, unit: string | null) => known.set(value, (known.get(value) ?? new Set()).add(unit));
  for (const { value, unit } of numbersIn(source)) add(value, unit);
  // "12 000" in a paper can also be two table cells or two values, so its parts count as well.
  for (const m of source.matchAll(/\d+(?:\.\d+)?/g)) if (!known.has(Number(m[0]))) add(Number(m[0]), null);
  for (const word of source.toLowerCase().match(/[a-z]+/g) ?? []) if (word in NUMBER_WORDS) add(NUMBER_WORDS[word], null);

  const wrong = numbersIn(plainText(version)).filter(({ value, unit }) => {
    const units = known.get(value);
    // A bare number in the paper may belong to a list such as "10, 20 and 40 mg".
    return !units || (unit !== null && !units.has(unit) && !units.has(null));
  });
  return [...new Set(wrong.map((n) => n.shown))];
}

/** The list's licence code and the link inside the paper must both say so. */
export function isReusableLicence(code: string | null | undefined, link: string | null | undefined): boolean {
  if (code === "CC BY") return /^https?:\/\/(www\.)?creativecommons\.org\/licenses\/by\/\d/.test(link ?? "");
  if (code === "CC0") return /^https?:\/\/(www\.)?creativecommons\.org\/publicdomain\/zero\/\d/.test(link ?? "");
  return false;
}

export function paperIdentifier(request: string): { kind: "pmcid" | "doi" | "pmid" | "title"; value: string } {
  const text = request.trim();
  const pmcid = text.match(/\bPMC\d+\b/i);
  if (pmcid) return { kind: "pmcid", value: pmcid[0].toUpperCase() };
  const doi = text.match(/\b10\.\d{4,9}\/\S+/);
  if (doi) return { kind: "doi", value: doi[0].replace(/[.,;)]+$/, "") };
  const pmid = text.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/i) ?? text.match(/^(?:pmid:?\s*)?(\d{5,9})$/i);
  if (pmid) return { kind: "pmid", value: pmid[1] };
  return { kind: "title", value: text };
}

export function percentRead(block: number, blockCount: number): number {
  return blockCount <= 1 ? 100 : Math.round((nearestPlace(block, blockCount) / (blockCount - 1)) * 100);
}

export function nearestPlace(block: number, blockCount: number): number {
  return Math.min(Math.max(0, Math.trunc(block)), Math.max(0, blockCount - 1));
}

export function searchPapers<P extends { title: string; authors: string; journal: string; specialty: Specialty }>(
  papers: P[], search: string, specialty: Specialty | null,
): P[] {
  const wanted = search.toLowerCase().split(/\s+/).filter(Boolean);
  return papers.filter((paper) => {
    const text = `${paper.title} ${paper.authors} ${paper.journal}`.toLowerCase();
    return (!specialty || paper.specialty === specialty) && wanted.every((word) => text.includes(word));
  });
}
