#!/usr/bin/env node
// Builds the reading site into site/ from adr/*.md, templates/ and web/.
// Usage: node scripts/build-site.mjs [out-dir]
// No dependencies. Netlify runs this on every deploy; site/ is not committed.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { STATUSES, loadAdrs, readTemplate } from "./adr.mjs";
import { escapeHtml as esc, inline, parseBlocks, render, renderBlock, slugify } from "./md.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = "https://github.com/svdesilva/decisions";
const AUTHOR = "https://sandeshdesilva.com";
const CORE = ["context", "decision", "consequences"];

// The SdS monogram: serif S d S with a magenta italic d, on #0a0a24.
const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22%3E%3Crect width=%2232%22 height=%2232%22 rx=%227%22 fill=%22%230a0a24%22/%3E%3Ctext x=%2216%22 y=%2221%22 text-anchor=%22middle%22 font-family=%22ui-serif,New York,Georgia,serif%22 font-size=%2214%22 font-weight=%22500%22 fill=%22%23f5f5f7%22%3ES%3Ctspan font-style=%22italic%22 fill=%22%23e0a590%22%3Ed%3C/tspan%3ES%3C/text%3E%3C/svg%3E";

const WORK = [
  ["celesta", "https://celesta-studio.netlify.app"],
  ["velvetrope", "https://velvetrope-ihnv.netlify.app"],
  ["lapse", "https://trylapse.netlify.app"],
];
/** A headline ends in the magenta full stop, unless it already ends in punctuation. */
const stop = (text) => (/[.!?]$/.test(text.trim()) ? "" : '<span class="stop">.</span>');

const SUN = `<svg viewBox="0 0 24 24" width="16" height="16"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></g></svg>`;
const MOON = `<svg viewBox="0 0 24 24" width="16" height="16"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" fill="currentColor"/></svg>`;

export const formatDate = (d) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  return new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
};
const statusClass = (s) => {
  const w = s.trim().split(/[\s(,]/)[0].toLowerCase();
  return STATUSES.includes(w) ? w : "other";
};
const pill = (s) => `<span class="pill ${statusClass(s)}">${esc(s.trim())}</span>`;
const minutes = (words) => Math.max(1, Math.round(words / 220));

/** Rewrites a link found in a Markdown file at `fromPath` (repo-relative) for a page at `prefix`. */
export function linkRewriter(fromPath, prefix, slugs) {
  return (href) => {
    if (/^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(href)) return href;
    const [path, hash = ""] = href.split("#");
    const target = posix.normalize(posix.join(posix.dirname(fromPath), path));
    const m = target.match(/^adr\/([^/]+)\.md$/);
    if (m && slugs.has(m[1])) return `${prefix}adr/${m[1]}.html${hash ? `#${hash}` : ""}`;
    if (target === "templates/adr-template.md") return `${prefix}template.html`;
    if (target === "README.md") return `${prefix}index.html`;
    return `${REPO}/blob/main/${target}${hash ? `#${hash}` : ""}`;
  };
}

function page({ title, description, path, prefix, body, current, site }) {
  const canonical = site ? `${site.replace(/\/$/, "")}/${path === "index.html" ? "" : path}` : "";
  const nav = (href, label, key, cls = "") =>
    `<a href="${prefix}${href}"${cls ? ` class="${cls}"` : ""}${current === key ? ' aria-current="page"' : ""}>${label}</a>`;
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#03031a" media="(prefers-color-scheme: dark)">
<meta name="theme-color" content="#f3f1ee" media="(prefers-color-scheme: light)">
<meta name="color-scheme" content="dark light">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">\n<meta property="og:url" content="${esc(canonical)}">\n` : ""}<meta property="og:type" content="${path.startsWith("adr/") ? "article" : "website"}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:site_name" content="decisions">
<meta name="twitter:card" content="summary">
<link rel="icon" href="${FAVICON}">
<script>
  // Apply the saved theme before first paint (dark unless the visitor chose light).
  try { const t = localStorage.getItem("decisions-theme"); if (t === "light" || t === "dark") document.documentElement.dataset.theme = t; } catch {}
</script>
<link rel="stylesheet" href="${prefix}sds.css">
<link rel="stylesheet" href="${prefix}style.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>

<header class="sds-header">
  <div class="wrap">
    <a class="monogram" href="${AUTHOR}" aria-label="Sandesh de Silva">S<em>d</em>S</a>
    <span class="slash" aria-hidden="true">/</span>
    <a class="project" href="${REPO}">decisions</a>
    <nav class="sds-nav" aria-label="Site">
      ${nav("index.html", "Records", "index", "hide-sm")}
      ${nav("index.html#how", "How it works", "how", "hide-sm")}
      ${nav("template.html", "Template", "template")}
      <a href="${REPO}">GitHub</a>
      <button type="button" class="theme-toggle" id="theme" aria-label="Switch to light mode" title="Light or dark">
        <span class="sun" aria-hidden="true">${SUN}</span>
        <span class="moon" aria-hidden="true">${MOON}</span>
      </button>
    </nav>
  </div>
</header>

<main id="main" class="wrap" tabindex="-1">
${body}
</main>

<footer class="sds-footer">
  <div class="wrap">
    <a class="sig" href="${AUTHOR}">Sandesh <em>de</em> Silva<span class="stop">.</span></a>
    <a href="${REPO}">GitHub</a>
    ${WORK.map(([name, href]) => `<a href="${href}">${name}</a>`).join("\n    ")}
    <span class="note">Records are generic and contain no customer material.</span>
    <span class="route">VIE → ATL SFO OXF</span>
  </div>
</footer>

<div class="toast" id="toast" role="status" aria-live="polite" hidden></div>
<script type="module" src="${prefix}app.js"></script>
<script src="${prefix}sds-field.js" defer></script>
</body>
</html>
`;
}

/** Section blocks, with standalone bold lines ("**Positive**") as sub-headings. */
function renderSection(blocks, opts) {
  return blocks
    .map((b) => {
      const lone = b.type === "paragraph" && b.text.trim().match(/^\*\*([^*]+)\*\*$/);
      if (lone) {
        const word = lone[1].trim().toLowerCase();
        const cls = word === "positive" ? ' class="plus"' : word === "negative" ? ' class="minus"' : "";
        return `<h3${cls}>${esc(lone[1].trim())}</h3>`;
      }
      return renderBlock(b, opts);
    })
    .join("\n");
}

function adrPage(adr, i, all, site) {
  const prefix = "../";
  const slugs = new Set(all.map((a) => a.slug));
  const opts = { link: linkRewriter(`adr/${adr.file}`, prefix, slugs) };
  let step = 0;
  const parts = adr.sections.map((s) => {
    const id = slugify(s.heading);
    const core = CORE.includes(id);
    const n = core ? String(++step).padStart(2, "0") : "";
    return {
      id,
      heading: s.heading,
      html: `<section class="part ${core ? `core ${id}` : "extra"}" id="${id}" aria-labelledby="${id}-h">
  <h2 id="${id}-h">${n ? `<span class="step" aria-hidden="true">${n}</span>` : ""}${esc(s.heading)}</h2>
  <div class="body">
${renderSection(s.blocks, opts)}
  </div>
</section>`,
    };
  });
  const prev = all[i - 1];
  const next = all[i + 1];
  const facts = [
    adr.status && `<li><span class="sr">Status: </span>${pill(adr.status)}</li>`,
    adr.date && `<li><time datetime="${esc(adr.date)}">${esc(formatDate(adr.date))}</time></li>`,
    adr.owner && `<li>Owner: ${esc(adr.owner)}</li>`,
    `<li>${minutes(adr.words)} min read</li>`,
    `<li><a href="${REPO}/blob/main/adr/${esc(adr.file)}">View source</a></li>`,
  ].filter(Boolean);

  const body = `<div class="doc">
  <article aria-labelledby="title">
    <header class="doc-head">
      <p class="kicker"><a href="${prefix}index.html">Decision records</a> · ADR ${esc(adr.number ?? "")}</p>
      <h1 id="title">${esc(adr.title)}${stop(adr.title)}</h1>
      <ul class="facts">${facts.join("")}</ul>
    </header>
    ${adr.summary ? `<div class="in-short"><p>In one line</p><p>${esc(adr.summary)}</p></div>` : ""}
    <div class="prose">
${parts.map((p) => p.html).join("\n")}
    </div>
    <nav class="pager" aria-label="More records">
      ${prev ? `<a class="earlier" href="${prev.slug}.html" rel="prev"><span>← ADR ${esc(prev.number)}</span><strong>${esc(prev.title)}</strong></a>` : ""}
      ${next ? `<a class="later" href="${next.slug}.html" rel="next"><span>ADR ${esc(next.number)} →</span><strong>${esc(next.title)}</strong></a>` : ""}
    </nav>
  </article>
  <aside class="toc glass sm" aria-label="On this page">
    <p>On this page</p>
    <ol>${parts.map((p) => `<li><a href="#${p.id}">${esc(p.heading)}</a></li>`).join("")}</ol>
    <p>Elsewhere</p>
    <div class="side-links"><a href="${prefix}index.html">All records</a><a href="${prefix}template.html">The template</a><a href="${REPO}/blob/main/adr/${esc(adr.file)}">Markdown source</a></div>
  </aside>
</div>`;

  return page({
    title: `ADR ${adr.number} · ${adr.title}`,
    description: adr.summary || adr.title,
    path: `adr/${adr.slug}.html`,
    prefix,
    body,
    current: "record",
    site,
  });
}

function indexPage(adrs, site) {
  const records = adrs
    .map(
      (a) => `<li class="record">
    <span class="num" aria-hidden="true">${esc(a.number ?? "")}</span>
    <div>
      <h3><a href="adr/${a.slug}.html"><span class="sr">ADR ${esc(a.number ?? "")}: </span>${esc(a.title)}</a></h3>
      <p class="sum">${esc(a.summary)}</p>
    </div>
    <div class="meta">${a.status ? pill(a.status) : ""}${a.date ? `<time datetime="${esc(a.date)}">${esc(formatDate(a.date))}</time>` : ""}</div>
  </li>`,
    )
    .join("\n  ");

  const body = `<section class="intro">
  <p class="eyebrow">Decision records</p>
  <h1>I write down the <em>why</em><span class="stop">.</span></h1>
  <p class="lede">Short records of the platform and AI product calls I make. What forced the decision, what I chose, what it costs. Partners can skim the reasoning, not just the outcome.</p>
  <div class="cta">
    <a class="btn primary" href="#records">Read the records</a>
    <a class="btn quiet" href="template.html">Use the template →</a>
  </div>
</section>

<ol class="steps" id="how" aria-label="How to read a record">
  <li><span class="n" aria-hidden="true">01</span><span><strong>Context</strong>What forced a decision now, and the constraints it had to respect.</span></li>
  <li><span class="n" aria-hidden="true">02</span><span><strong>Decision</strong>What was chosen, stated so it can be checked against later.</span></li>
  <li><span class="n" aria-hidden="true">03</span><span><strong>Consequences</strong>What improves, what gets harder, and what to watch in production.</span></li>
</ol>

<div class="section-head" id="records">
  <h2>Records<span class="stop">.</span></h2>
  <p>${adrs.length} decision${adrs.length === 1 ? "" : "s"} · oldest first</p>
</div>
<ol class="records glass" aria-label="Decision records">
  ${records}
</ol>

<section class="next-card glass" aria-labelledby="next-h">
  <div>
    <h2 id="next-h">Write the next one<span class="stop">.</span></h2>
    <p>Every record follows one template. CI holds new records to its required sections and checks each one is listed in the index.</p>
  </div>
  <a class="btn primary" href="template.html">Open the template</a>
</section>`;

  return page({
    title: "Decisions · architecture and product decision records",
    description: "Architecture and product decision records for platform and AI work: context, decision and consequences, written so partners can skim the why.",
    path: "index.html",
    prefix: "",
    body,
    current: "index",
    site,
  });
}

function templatePage(md, site) {
  const t = readTemplate(md);
  const fields = t.fields.required.map((f) => `<code>${esc(f[0].toUpperCase() + f.slice(1))}</code>`).join(" and ");
  const sections = t.headings.required.map((h) => `<code>## ${esc(h)}</code>`).join(", ");
  const optional = [...t.headings.optional.map((h) => `<code>## ${esc(h)}</code>`)].join(", ");
  const rules = [
    `<strong>File name</strong> <code>adr/NNNN-short-title.md</code>, numbered in order, with a first line of <code># ADR NNNN — Title</code>.`,
    `<strong>Fields</strong> ${fields}. Status starts with one of ${STATUSES.map((s) => `<code>${s}</code>`).join(", ")}; the date is written YYYY-MM-DD.`,
    `<strong>Sections</strong> ${sections}, in that order and not empty.${optional ? ` ${optional} is recommended.` : ""} Add others (mitigations, what to watch) as needed.`,
    `<strong>Index</strong> A row in the README table linking to the new file.`,
  ];
  const body = `<section class="intro">
  <p class="eyebrow">Template</p>
  <h1>Start a <em>record</em><span class="stop">.</span></h1>
  <p class="lede">Copy the template, fill in each section, open a pull request. One decision per record, in words a partner team can act on.</p>
</section>

<div class="tpl">
  <section class="card glass" aria-labelledby="src-h">
    <div class="card-head">
      <h2 id="src-h">Markdown</h2>
      <div class="actions">
        <button type="button" class="btn sm primary" id="copy">Copy as Markdown</button>
        <button type="button" class="btn sm" id="download">Download .md</button>
      </div>
    </div>
    <pre class="source" id="template-source" tabindex="0" aria-label="Template source">${esc(md)}</pre>
  </section>
  <div>
    <section class="card glass" aria-labelledby="rules-h">
      <div class="card-head"><h2 id="rules-h">What CI checks</h2></div>
      <ul class="rules">${rules.map((r) => `<li><span class="tick" aria-hidden="true">✓</span><span>${r}</span></li>`).join("")}</ul>
    </section>
    <section class="card glass prose rendered" aria-labelledby="preview-h">
      <div class="card-head"><h2 id="preview-h">Preview</h2></div>
      ${render(md)}
    </section>
  </div>
</div>`;

  return page({
    title: "ADR template · decisions",
    description: "A short architecture decision record template: context, decision, consequences and alternatives. Copy it as Markdown.",
    path: "template.html",
    prefix: "",
    body,
    current: "template",
    site,
  });
}

function notFoundPage(site) {
  const body = `<section class="intro">
  <p class="eyebrow">Not found</p>
  <h1>No record <em>here</em><span class="stop">.</span></h1>
  <p class="lede">The page may have moved. Every decision is listed on the index.</p>
  <div class="cta"><a class="btn primary" href="/">All records</a></div>
</section>`;
  // Served at any depth, so assets are referenced from the site root.
  return page({ title: "Not found · decisions", description: "Page not found.", path: "404.html", prefix: "/", body, current: "", site });
}

/** Build the whole site. Returns what was written, for tests. */
export function build({ root = ROOT, out = join(root, "site"), site = process.env.URL || "" } = {}) {
  const adrs = loadAdrs(root);
  const template = readFileSync(join(root, "templates", "adr-template.md"), "utf8");
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, "adr"), { recursive: true });
  cpSync(join(root, "web"), out, { recursive: true });

  const pages = { "index.html": indexPage(adrs, site), "template.html": templatePage(template, site), "404.html": notFoundPage(site) };
  adrs.forEach((a, i) => (pages[`adr/${a.slug}.html`] = adrPage(a, i, adrs, site)));
  for (const [path, html] of Object.entries(pages)) writeFileSync(join(out, path), html);
  return { out, adrs, pages: Object.keys(pages) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] ? resolve(process.argv[2]) : undefined;
  const result = build(out ? { out } : {});
  console.log(`Built ${result.pages.length} pages (${result.adrs.length} records) into ${result.out}`);
}

// Re-exported for tests.
export { inline, parseBlocks };
