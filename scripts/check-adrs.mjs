#!/usr/bin/env node
// Checks every decision record against the template and the README index.
// Usage: node scripts/check-adrs.mjs [repo-root]
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ADR_FILE, STATUSES, TITLE_LINE, readAdr, readIndex, readTemplate } from "./adr.mjs";

/** Returns a list of problems, each `{ file, message }`. Empty means all good. */
export function checkRepo(root) {
  const problems = [];
  const add = (file, message) => problems.push({ file, message });
  const template = readTemplate(readFileSync(join(root, "templates", "adr-template.md"), "utf8"));
  const index = readIndex(readFileSync(join(root, "README.md"), "utf8"));
  const files = readdirSync(join(root, "adr")).filter((f) => f.endsWith(".md")).sort();
  const seen = new Map();

  for (const file of files) {
    const where = `adr/${file}`;
    const name = file.match(ADR_FILE);
    if (!name) {
      add(where, "file name must be NNNN-lower-case-words.md");
      continue;
    }
    const md = readFileSync(join(root, "adr", file), "utf8");
    const adr = readAdr(file, md);

    if (seen.has(adr.number)) add(where, `number ${adr.number} is already used by adr/${seen.get(adr.number)}`);
    seen.set(adr.number, file);

    const first = md.split(/\r?\n/).find((l) => l.trim() !== "") ?? "";
    const t = first.match(TITLE_LINE);
    if (!t) add(where, 'first line must be "# ADR NNNN — Title"');
    else if (t[1] !== adr.number) add(where, `title says ADR ${t[1]} but the file name says ${adr.number}`);

    for (const field of template.fields.required) {
      if (!adr.fields[field] || !adr.fields[field].trim()) add(where, `missing "- **${field[0].toUpperCase()}${field.slice(1)}:**" line`);
    }
    if (adr.fields.status) {
      const word = adr.fields.status.trim().split(/[\s(,]/)[0].toLowerCase();
      if (!STATUSES.includes(word)) add(where, `status "${adr.fields.status}" should start with one of: ${STATUSES.join(", ")}`);
    }
    if (adr.fields.date) {
      const d = adr.fields.date.trim();
      const ok = /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
      if (!ok) add(where, `date "${d}" must be a real date written YYYY-MM-DD`);
    }

    const headings = adr.sections.map((s) => s.heading.toLowerCase());
    let last = -1;
    for (const want of template.headings.required) {
      const at = headings.indexOf(want.toLowerCase());
      if (at === -1) add(where, `missing required section "## ${want}"`);
      else if (at < last) add(where, `section "## ${want}" is out of order (template order: ${template.headings.required.join(", ")})`);
      else {
        if (!adr.sections[at].blocks.length) add(where, `section "## ${want}" is empty`);
        last = at;
      }
    }

    if (!index.has(file)) add("README.md", `index does not link to adr/${file}`);
  }

  for (const linked of index.keys()) {
    if (!files.includes(linked)) add("README.md", `index links to adr/${linked}, which does not exist`);
  }
  return problems;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(process.argv[2] ?? join(fileURLToPath(import.meta.url), "..", ".."));
  const problems = checkRepo(root);
  if (problems.length) {
    for (const p of problems) console.error(`${p.file}: ${p.message}`);
    console.error(`\n${problems.length} problem${problems.length === 1 ? "" : "s"}. See templates/adr-template.md.`);
    process.exit(1);
  }
  console.log("All decision records follow the template and are listed in the README index.");
}
