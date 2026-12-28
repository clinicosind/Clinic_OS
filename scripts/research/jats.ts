// Turns the XML that PubMed Central gives for a paper into plain blocks of text.
import type { ResearchBlock } from "@saarthi/core/domain/research";

type Node = { name: string; attrs: Record<string, string>; kids: (Node | string)[] };

export type ParsedPaper = {
  articleType: string;
  title: string;
  authors: string;
  journal: string;
  year: number | null;
  licenceLink: string;
  blocks: ResearchBlock[];
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (text: string) =>
  text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, code: string) => {
    if (/^#x/i.test(code)) return String.fromCodePoint(parseInt(code.slice(2), 16));
    if (code[0] === "#") return String.fromCodePoint(Number(code.slice(1)));
    return ENTITIES[code] ?? whole;
  });

export function parseXml(xml: string): Node {
  const root: Node = { name: "", attrs: {}, kids: [] };
  const open = [root];
  const tokens = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>[]*(?:\[[\s\S]*?\])?[^>]*>|<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  let end = 0;
  for (const m of xml.matchAll(tokens)) {
    if (m.index !== end) throw new Error("This paper's XML could not be read.");
    end = m.index + m[0].length;
    const top = open[open.length - 1];
    if (m[1] !== undefined) top.kids.push(m[1]);
    else if (m[6] !== undefined) top.kids.push(decode(m[6]));
    else if (m[3] && m[2]) {
      if (open.pop()?.name !== m[3] || !open.length) throw new Error("This paper's XML could not be read.");
    } else if (m[3]) {
      const attrs = Object.fromEntries([...m[4].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((a) => [a[1], decode(a[2] ?? a[3])]));
      const node: Node = { name: m[3], attrs, kids: [] };
      top.kids.push(node);
      if (!m[5]) open.push(node);
    }
  }
  if (end !== xml.length || open.length !== 1) throw new Error("This paper's XML could not be read.");
  return root;
}

const elements = (node: Node) => node.kids.filter((kid): kid is Node => typeof kid !== "string");
function all(node: Node, name: string): Node[] {
  return elements(node).flatMap((kid) => (kid.name === name ? [kid] : all(kid, name)));
}
const child = (node: Node | undefined, name: string) => node && elements(node).find((kid) => kid.name === name);

// Shown as blocks of their own, or not part of the reading text.
const BLOCKS = new Set(["table-wrap", "fig", "fig-group", "list", "disp-quote", "boxed-text", "supplementary-material", "table-wrap-group", "def-list"]);
const SEE_ORIGINAL = "[formula: see the original paper]";

function inline(node: Node): string {
  return node.kids.map((kid) => {
    if (typeof kid === "string") return kid;
    if (BLOCKS.has(kid.name) || ["fn", "label", "object-id", "tex-math"].includes(kid.name)) return "";
    if (kid.name === "xref") return kid.attrs["ref-type"] === "bibr" ? "" : inline(kid);
    // Without the mark, 10 to the power 6 would read as 106.
    if (kid.name === "sup") { const t = inline(kid); return /^[\s,–-]*$/.test(t) ? "" : /^[-−–+]?\d/.test(t.trim()) ? `^${t.trim()}` : t; }
    if (kid.name === "disp-formula") return ` ${SEE_ORIGINAL} `;
    if (kid.name === "inline-formula") return /<(mml:)?(msup|msub|mfrac|msqrt|mtable)/.test(shape(kid)) || all(kid, "tex-math").length ? SEE_ORIGINAL : inline(kid);
    if (kid.name === "break") return " ";
    return inline(kid);
  }).join("");
}
const shape = (node: Node): string => elements(node).map((kid) => `<${kid.name}${shape(kid)}`).join("");

const tidy = (text: string) => text
  .replace(/[ \t\r\n]+/g, " ")
  .replace(/\[[\s,;–-]*\]|\([\s,;–-]*\)/g, "") // brackets left empty by removed references
  .replace(/\s+([.,;:)\]])/g, "$1").trim();
const textOf = (node: Node | undefined) => (node ? tidy(inline(node)) : "");

/** Rows as they look on the page: a cell that spans several places is repeated in each. */
function tableRows(table: Node): string[][] {
  const grid: string[][] = [];
  all(table, "tr").forEach((tr, y) => {
    grid[y] ??= [];
    let x = 0;
    for (const cell of elements(tr).filter((n) => n.name === "td" || n.name === "th")) {
      while (grid[y][x] !== undefined) x++;
      const text = textOf(cell);
      for (let dy = 0; dy < (Number(cell.attrs.rowspan) || 1); dy++) {
        for (let dx = 0; dx < (Number(cell.attrs.colspan) || 1); dx++) (grid[y + dy] ??= [])[x + dx] = text;
      }
    }
  });
  const width = Math.max(0, ...grid.map((row) => row.length));
  return grid.map((row) => Array.from({ length: width }, (_, i) => row[i] ?? "")).filter((row) => row.some(Boolean));
}

function blocksOf(node: Node): ResearchBlock[] {
  const add = (kind: ResearchBlock["kind"], text: string): ResearchBlock[] => (text ? [{ kind, text }] : []);
  return elements(node).flatMap((kid): ResearchBlock[] => {
    const name = [textOf(child(kid, "label")), textOf(child(kid, "caption"))].filter(Boolean).join(". ").replace("..", ".");
    switch (kid.name) {
      case "title": return add("heading", textOf(kid));
      case "p": return [...add("paragraph", textOf(kid)), ...blocksOf({ ...kid, kids: elements(kid).filter((n) => BLOCKS.has(n.name)) })];
      case "list": return all(kid, "list-item").flatMap((item) => add("bullet", tidy(elements(item).map(inline).join(" "))));
      case "fig": return add("caption", name && `${name} (See the figure in the original paper.)`);
      case "table-wrap": {
        const rows = all(kid, "table").flatMap(tableRows);
        const notes = add("caption", tidy(all(kid, "table-wrap-foot").map((foot) => all(foot, "p").map(inline).join(" ")).join(" ")));
        return rows.length ? [{ kind: "table", text: name, rows }, ...notes] : add("caption", `${name} (See the table in the original paper.)`);
      }
      case "sec": case "fig-group": case "table-wrap-group": case "boxed-text": case "disp-quote": return blocksOf(kid);
      case "disp-formula": return add("paragraph", SEE_ORIGINAL);
      default: return [];
    }
  });
}

export function parsePaper(xml: string): ParsedPaper {
  const article = all(parseXml(xml), "article")[0];
  const front = child(article, "front");
  const meta = child(front, "article-meta");
  if (!article || !front || !meta) throw new Error("This is not a paper with details and text.");

  const names = all(meta, "contrib").filter((c) => (c.attrs["contrib-type"] ?? "author") === "author").flatMap((c) => {
    const name = all(c, "name")[0];
    const full = name ? `${textOf(child(name, "given-names"))} ${textOf(child(name, "surname"))}`.trim() : textOf(all(c, "collab")[0]);
    return full ? [full] : [];
  });
  const licence = all(meta, "license")[0];
  const licenceLink = licence && [
    licence.attrs["xlink:href"], ...all(licence, "ali:license_ref").map(textOf), ...all(licence, "ext-link").map((l) => l.attrs["xlink:href"]),
  ].find((link) => link?.includes("creativecommons.org"));
  const years = all(meta, "pub-date").map((d) => Number(textOf(child(d, "year")))).filter(Boolean);
  const abstract = elements(meta).find((n) => n.name === "abstract" && !n.attrs["abstract-type"]);
  const body = child(article, "body");
  const money = [...all(meta, "funding-statement"), ...all(article, "fn").filter((fn) => /conflict|coi/i.test(fn.attrs["fn-type"] ?? ""))].map(textOf).filter(Boolean);

  return {
    articleType: article.attrs["article-type"] ?? "",
    title: textOf(all(meta, "article-title")[0]),
    authors: names.length > 6 ? `${names.slice(0, 6).join(", ")} and ${names.length - 6} more` : names.join(", "),
    journal: textOf(all(front, "journal-title")[0]),
    year: years.length ? Math.min(...years) : null,
    licenceLink: (licenceLink ?? "").trim().replace(/^http:/, "https:").replace("//www.", "//"),
    blocks: [
      ...(abstract ? [{ kind: "heading" as const, text: "Abstract" }, ...blocksOf(abstract).filter((b) => b.kind !== "heading" || !/^abstract$/i.test(b.text))] : []),
      ...(body ? blocksOf(body) : []),
      ...(money.length ? [{ kind: "heading" as const, text: "Funding and conflicts of interest" }, ...money.map((text) => ({ kind: "paragraph" as const, text }))] : []),
    ],
  };
}
