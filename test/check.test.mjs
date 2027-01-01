import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkRepo } from "../scripts/check-adrs.mjs";
import { readTemplate } from "../scripts/adr.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

function scratchRepo() {
  const dir = mkdtempSync(join(tmpdir(), "adr-check-"));
  for (const p of ["README.md", "adr", "templates"]) cpSync(join(ROOT, p), join(dir, p), { recursive: true });
  return dir;
}

const GOOD = `# ADR 0099 — Example record

- **Status:** Proposed
- **Date:** 2027-01-01

## Context

Something changed.

## Decision

We chose one option.

## Consequences

Some things get easier.
`;

function withRecord(body, { listed = true, file = "0099-example-record.md" } = {}) {
  const dir = scratchRepo();
  writeFileSync(join(dir, "adr", file), body);
  if (listed) {
    const readme = readFileSync(join(dir, "README.md"), "utf8").replace(
      /(\| \[0004\][^\n]*\n)/,
      `$1| [0099](adr/${file}) | Example |\n`,
    );
    writeFileSync(join(dir, "README.md"), readme);
  }
  return dir;
}

const messages = (dir) => {
  try {
    return checkRepo(dir).map((p) => `${p.file}: ${p.message}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

test("the repository's own records pass", () => {
  assert.deepEqual(checkRepo(ROOT), []);
});

test("the template marks which sections are required", () => {
  const t = readTemplate(readFileSync(join(ROOT, "templates", "adr-template.md"), "utf8"));
  assert.deepEqual(t.headings.required, ["Context", "Decision", "Consequences"]);
  assert.deepEqual(t.headings.optional, ["Alternatives considered"]);
  assert.deepEqual(t.fields.required, ["status", "date"]);
});

test("a well-formed, listed record passes", () => {
  assert.deepEqual(messages(withRecord(GOOD)), []);
});

test("a record missing from the README index fails", () => {
  assert.deepEqual(messages(withRecord(GOOD, { listed: false })), ["README.md: index does not link to adr/0099-example-record.md"]);
});

test("missing or misordered sections fail", () => {
  const missing = messages(withRecord(GOOD.replace("## Consequences\n\nSome things get easier.\n", "")));
  assert.deepEqual(missing, ['adr/0099-example-record.md: missing required section "## Consequences"']);
  const swapped = GOOD.replace("## Context\n\nSomething changed.\n\n## Decision\n\nWe chose one option.", "## Decision\n\nWe chose one option.\n\n## Context\n\nSomething changed.");
  assert.match(messages(withRecord(swapped)).join("\n"), /"## Decision" is out of order/);
});

test("empty sections, bad fields, bad titles and bad names fail", () => {
  assert.match(messages(withRecord(GOOD.replace("We chose one option.\n", ""))).join("\n"), /"## Decision" is empty/);
  assert.match(messages(withRecord(GOOD.replace("Proposed", "Maybe"))).join("\n"), /status "Maybe"/);
  assert.match(messages(withRecord(GOOD.replace("2027-01-01", "2027-02-30"))).join("\n"), /real date/);
  assert.match(messages(withRecord(GOOD.replace("- **Date:** 2027-01-01\n", ""))).join("\n"), /missing "- \*\*Date:\*\*"/);
  assert.match(messages(withRecord(GOOD.replace("ADR 0099", "ADR 0098"))).join("\n"), /title says ADR 0098/);
  assert.match(messages(withRecord(GOOD, { file: "99-Example.md", listed: false })).join("\n"), /file name must be/);
});

test("a reused number and a dangling index link fail", () => {
  const dir = withRecord(GOOD.replace("0099", "0004"), { file: "0004-duplicate.md" });
  const out = messages(dir).join("\n");
  assert.match(out, /number 0004 is already used/);
  const dir2 = scratchRepo();
  writeFileSync(join(dir2, "README.md"), readFileSync(join(dir2, "README.md"), "utf8") + "\n| [0100](adr/0100-missing.md) | Gone |\n");
  assert.match(messages(dir2).join("\n"), /0100-missing.md, which does not exist/);
});
