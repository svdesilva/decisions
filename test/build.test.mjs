import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { build, formatDate, linkRewriter } from "../scripts/build-site.mjs";
import { summarize, readSections } from "../scripts/adr.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const out = mkdtempSync(join(tmpdir(), "decisions-site-"));
const result = build({ root: ROOT, out, site: "" });
test.after(() => rmSync(out, { recursive: true, force: true }));

const records = readdirSync(join(ROOT, "adr")).filter((f) => f.endsWith(".md"));
const read = (p) => readFileSync(join(out, p), "utf8");
const htmlFiles = result.pages;

test("every record gets a page with its title, status and sections", () => {
  assert.equal(result.adrs.length, records.length);
  for (const f of records) {
    const page = `adr/${f.replace(/\.md$/, "")}.html`;
    assert.ok(existsSync(join(out, page)), `${page} was not written`);
    const html = read(page);
    const adr = result.adrs.find((a) => a.file === f);
    assert.ok(html.includes(`<h1 id="title">`), page);
    assert.ok(html.includes(adr.status), `${page} shows its status`);
    for (const id of ["context", "decision", "consequences"]) assert.ok(html.includes(`id="${id}"`), `${page} has #${id}`);
  }
});

test("the index lists every record with title, status, date and summary", () => {
  const html = read("index.html");
  for (const adr of result.adrs) {
    assert.ok(html.includes(`href="adr/${adr.slug}.html"`), `index links ${adr.slug}`);
    assert.ok(adr.summary.length > 20, `${adr.file} has a summary`);
    const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    assert.ok(html.includes(esc(adr.summary)), `index shows the summary of ${adr.file}`);
    assert.ok(html.includes(formatDate(adr.date)), `index shows the date of ${adr.file}`);
  }
  assert.equal((html.match(/<li class="record">/g) || []).length, records.length);
});

test("every internal link and asset resolves", () => {
  for (const page of htmlFiles) {
    if (page === "404.html") continue; // uses root-relative links, checked below
    const html = read(page);
    for (const [, attr] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https?:|data:|mailto:)/.test(attr)) continue;
      const [path, hash] = attr.split("#");
      const target = path ? normalize(join(dirname(page), path)) : page;
      assert.ok(existsSync(join(out, target)), `${page} links to missing ${attr}`);
      if (hash) assert.ok(read(target).includes(`id="${hash}"`), `${page} links to missing anchor ${attr}`);
    }
  }
  for (const [, attr] of read("404.html").matchAll(/(?:href|src)="(\/[^"#]*)/g)) {
    assert.ok(existsSync(join(out, attr === "/" ? "index.html" : attr.slice(1))), `404 links to missing ${attr}`);
  }
});

test("no third-party requests: only local assets and outbound links", () => {
  for (const page of htmlFiles) {
    const html = read(page);
    for (const [, src] of html.matchAll(/<(?:script|link|img)[^>]+(?:src|href)="(https?:[^"]+)"/g)) {
      assert.fail(`${page} loads ${src}`);
    }
  }
});

test("links between records and to repo files are rewritten", () => {
  const slugs = new Set(["0001-a"]);
  const link = linkRewriter("adr/0002-b.md", "../", slugs);
  assert.equal(link("0001-a.md"), "../adr/0001-a.html");
  assert.equal(link("0001-a.md#context"), "../adr/0001-a.html#context");
  assert.equal(link("../templates/adr-template.md"), "../template.html");
  assert.equal(link("../LICENSE"), "https://github.com/svdesilva/decisions/blob/main/LICENSE");
  assert.equal(link("https://example.com"), "https://example.com");
});

test("the template page carries the raw template for copying", () => {
  const html = read("template.html");
  const md = readFileSync(join(ROOT, "templates", "adr-template.md"), "utf8");
  const esc = md.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  assert.ok(html.includes(`id="template-source"`));
  assert.ok(html.includes(esc), "template source is embedded verbatim");
  assert.ok(html.includes('id="copy"') && html.includes('id="download"'));
});

test("canonical URLs only when the site URL is known", () => {
  assert.ok(!read("index.html").includes('rel="canonical"'));
  const out2 = mkdtempSync(join(tmpdir(), "decisions-site-"));
  try {
    build({ root: ROOT, out: out2, site: "https://example.netlify.app" });
    assert.ok(readFileSync(join(out2, "index.html"), "utf8").includes('<link rel="canonical" href="https://example.netlify.app/">'));
  } finally {
    rmSync(out2, { recursive: true, force: true });
  }
});

test("summaries come from the record's own decision", () => {
  const s = (md) => summarize(readSections(md), "Fallback topic");
  assert.equal(s("## Decision\n\nWe pick A. Then more.\n"), "We pick A.");
  assert.equal(s("## Decision\n\nWe require:\n\n1. **A plan** — x.\n2. **Checks** y.\n"), "We require: a plan and checks.");
  assert.equal(s("## Decision\n\n- **Do X** (aside).\n- Do Y.\n"), "Do X; do Y.");
  assert.equal(s("## Context\n\nNo decision yet.\n"), "Fallback topic");
  assert.equal(formatDate("2026-12-11"), "11 December 2026");
});
