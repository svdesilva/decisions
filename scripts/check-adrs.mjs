#!/usr/bin/env node
// Checks that every decision record in adr/ is well formed and indexed.
//
// Usage: node scripts/check-adrs.mjs [repo-root]
// Requires Node 20 or later. No dependencies.
// Exits 0 when all checks pass, 1 when any fail.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
const adrDir = join(root, "adr");
const readmePath = join(root, "README.md");

const REQUIRED_HEADINGS = ["Context", "Decision", "Consequences"];
const STATUSES = ["proposed", "accepted", "rejected", "deprecated", "superseded"];
const FILE_NAME = /^(\d{4})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;

const errors = [];
const fail = (file, message) => errors.push(`${file}: ${message}`);

// Relative markdown links in a file must point at something that exists.
function checkLinks(file, text, baseDir) {
  for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(?:[a-z][a-z0-9+.-]*:|#)/i.test(target)) continue; // URLs, mailto:, in-page anchors
    const path = decodeURIComponent(target.split("#")[0]);
    if (!existsSync(join(baseDir, path))) fail(file, `broken relative link "${target}"`);
  }
}

// Rejects impossible dates such as 2026-02-30, which Date would roll over.
function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

if (!existsSync(adrDir)) {
  console.error(`No adr/ directory under ${root}`);
  process.exit(1);
}

const records = [];
for (const name of readdirSync(adrDir).sort()) {
  if (!name.endsWith(".md")) continue;
  const file = `adr/${name}`;
  const match = FILE_NAME.exec(name);
  if (!match) {
    fail(file, 'file name must look like "NNNN-short-kebab-title.md"');
    continue;
  }
  records.push({ name, file, number: match[1], text: readFileSync(join(adrDir, name), "utf8") });
}

if (records.length === 0) fail("adr/", "no decision records found");

const numbers = new Set(records.map((r) => r.number));

// Numbering: 0001, 0002, ... with no gaps or duplicates.
records.forEach((record, i) => {
  const expected = String(i + 1).padStart(4, "0");
  if (record.number !== expected) {
    fail(record.file, `expected number ${expected} (records must be numbered from 0001 with no gaps or duplicates)`);
  }
});

for (const { file, number, text } of records) {
  const lines = text.split(/\r?\n/);

  // Title: "# ADR NNNN — Title", with the number matching the file name.
  const title = lines.find((line) => line.startsWith("# "));
  const titleMatch = title && /^# ADR (\d{4}) — \S/.exec(title);
  if (!titleMatch) fail(file, 'first heading must look like "# ADR NNNN — Title"');
  else if (titleMatch[1] !== number) fail(file, `title says ADR ${titleMatch[1]} but file name says ${number}`);

  // Status: one of STATUSES; "Superseded by ADR NNNN" must name a record that exists.
  const status = /^- \*\*Status:\*\* (.+?)\s*$/m.exec(text)?.[1];
  if (!status) {
    fail(file, 'missing "- **Status:** ..." line');
  } else {
    const word = status.split(/\s/)[0].toLowerCase();
    if (!STATUSES.includes(word)) {
      fail(file, `status "${status}" is not one of: ${STATUSES.join(", ")}`);
    }
    const supersededBy = /^superseded by adr (\d{4})\b/i.exec(status)?.[1];
    if (supersededBy && !numbers.has(supersededBy)) {
      fail(file, `superseded by ADR ${supersededBy}, which does not exist`);
    }
  }

  // Date: a real calendar date in YYYY-MM-DD form.
  const date = /^- \*\*Date:\*\* (.+?)\s*$/m.exec(text)?.[1];
  if (!date) {
    fail(file, 'missing "- **Date:** YYYY-MM-DD" line');
  } else if (!isCalendarDate(date)) {
    fail(file, `date "${date}" is not a valid YYYY-MM-DD date`);
  }

  // Required sections.
  const headings = new Set(lines.filter((l) => l.startsWith("## ")).map((l) => l.slice(3).trim()));
  for (const heading of REQUIRED_HEADINGS) {
    if (!headings.has(heading)) fail(file, `missing required section "## ${heading}"`);
  }

  checkLinks(file, text, adrDir);
}

// README index: every record listed once, as [NNNN](adr/file.md).
if (!existsSync(readmePath)) {
  fail("README.md", "not found");
} else {
  const readme = readFileSync(readmePath, "utf8");
  const indexed = [...readme.matchAll(/^\|\s*\[(\d{4})\]\(adr\/([^)]+)\)/gm)];
  for (const { file, name, number } of records) {
    const rows = indexed.filter(([, , target]) => target === name);
    if (rows.length === 0) fail("README.md", `index is missing a row for ${file}`);
    else if (rows.length > 1) fail("README.md", `index lists ${file} more than once`);
    else if (rows[0][1] !== number) fail("README.md", `index row for ${file} is labelled ${rows[0][1]}`);
  }
  checkLinks("README.md", readme, root);
}

if (errors.length > 0) {
  console.error(`check-adrs: ${errors.length} problem(s) found\n`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(`check-adrs: ${records.length} records OK`);
