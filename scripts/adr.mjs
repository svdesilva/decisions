// Reading decision records: metadata, sections and a one-line summary.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parseBlocks, plainText } from "./md.mjs";

export const ADR_FILE = /^(\d{4})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
export const TITLE_LINE = /^#\s+ADR[ -](\d{4}|X{4})\s+[—–-]\s+(.+?)\s*$/;
export const STATUSES = ["proposed", "accepted", "superseded", "deprecated", "rejected"];

/** `- **Status:** Accepted` style metadata lines at the top of a record. */
export function readFields(md) {
  const fields = {};
  for (const line of md.split(/\r?\n/)) {
    if (/^##\s/.test(line)) break;
    const m = line.match(/^\s*[-*]\s+\*\*([^*:]+):\*\*\s*(.*?)\s*$/);
    if (m) fields[m[1].trim().toLowerCase()] = m[2];
  }
  return fields;
}

/** Split a record into its `##` sections, each with its parsed blocks. */
export function readSections(md) {
  const sections = [];
  let current = null;
  for (const b of parseBlocks(md)) {
    if (b.type === "heading" && b.level === 2) {
      current = { heading: plainText(b.text), blocks: [] };
      sections.push(current);
    } else if (current) current.blocks.push(b);
  }
  return sections;
}

const sentence = (text) => {
  const flat = text.replace(/\s*\n\s*/g, " ").trim();
  const m = flat.match(/^(.+?[.!?:])(\s|$)/);
  return m ? m[1] : flat;
};

const lowerFirst = (s) => (/^[A-Z](?![A-Z])/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

const joinList = (items) =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")}${items.length > 2 ? "," : ""} and ${items[items.length - 1]}`;

/**
 * One line that says what was decided, taken from the record's own words:
 * the first sentence of the Decision section. A sentence that introduces a
 * list ("ships without:") is completed with the list's bold lead-ins; a
 * decision written only as a list becomes its items joined into a sentence.
 * Falls back to `fallback` (the README index topic) and then the Context.
 */
export function summarize(sections, fallback = "") {
  const find = (name) => sections.find((s) => s.heading.toLowerCase() === name);
  const decision = find("decision");
  if (decision) {
    const [first, second] = decision.blocks;
    if (first?.type === "paragraph") {
      const lead = plainText(sentence(first.text));
      if (!lead.endsWith(":")) return lead;
      if (second?.type === "list") {
        const heads = second.items.map((it) => it.text.match(/^\*\*(.+?)\*\*/)?.[1]).filter(Boolean);
        if (heads.length === second.items.length) {
          return `${lead} ${joinList(heads.map((h) => lowerFirst(plainText(h).replace(/[.:,;]+$/, ""))))}.`;
        }
      }
      return lead.replace(/:$/, ".");
    }
    if (first?.type === "list") {
      // A decision written as a list: its items, without asides, as one sentence.
      const items = first.items.map((it, k) => {
        const text = plainText(it.text).replace(/\s*\([^)]*\)/g, "").replace(/[.;:,\s]+$/, "");
        return k ? lowerFirst(text) : text;
      });
      return `${items.join("; ")}.`;
    }
  }
  if (fallback) return fallback;
  const context = find("context");
  const para = context?.blocks.find((b) => b.type === "paragraph");
  return para ? plainText(sentence(para.text)) : "";
}

/** The README index: which record files it links to, with their topic text. */
export function readIndex(readme) {
  const entries = new Map();
  for (const line of readme.split(/\r?\n/)) {
    const m = line.match(/^\|\s*\[[^\]]*\]\((?:\.\/)?adr\/([^)]+\.md)\)\s*\|\s*(.*?)\s*\|\s*$/);
    if (m) entries.set(m[1], plainText(m[2]));
  }
  return entries;
}

/** Parse one record. */
export function readAdr(file, md, topics = new Map()) {
  const first = md.split(/\r?\n/).find((l) => l.trim() !== "") ?? "";
  const t = first.match(TITLE_LINE);
  const fields = readFields(md);
  const sections = readSections(md);
  const number = file.match(ADR_FILE)?.[1] ?? null;
  return {
    file,
    slug: file.replace(/\.md$/, ""),
    number,
    title: t ? plainText(t[2]) : plainText(first.replace(/^#+\s*/, "")),
    status: fields.status ?? "",
    date: fields.date ?? "",
    owner: fields.owner ?? "",
    fields,
    sections,
    summary: summarize(sections, topics.get(file) ?? ""),
    words: plainText(md).split(/\s+/).filter(Boolean).length,
    source: md,
  };
}

/** Every record in `dir`, in number order. */
export function loadAdrs(root) {
  const readme = readFileSync(join(root, "README.md"), "utf8");
  const topics = readIndex(readme);
  return readdirSync(join(root, "adr"))
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((f) => readAdr(f, readFileSync(join(root, "adr", f), "utf8"), topics));
}

/**
 * What the template asks for: its `##` headings and `- **Field:**` lines.
 * A heading or field followed by `<!-- optional -->` on the same line is
 * recommended, not required.
 */
export function readTemplate(md) {
  const required = [];
  const optional = [];
  const fields = { required: [], optional: [] };
  for (const line of md.split(/\r?\n/)) {
    const opt = /<!--\s*optional\s*-->/i.test(line);
    const clean = line.replace(/<!--[\s\S]*?-->/g, "").trimEnd();
    const h = clean.match(/^##\s+(.+?)\s*$/);
    if (h) (opt ? optional : required).push(h[1]);
    const f = clean.match(/^\s*[-*]\s+\*\*([^*:]+):\*\*/);
    if (f && !required.length) (opt ? fields.optional : fields.required).push(f[1].trim().toLowerCase());
  }
  return { headings: { required, optional }, fields };
}
