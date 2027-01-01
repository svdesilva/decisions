// A small, dependency-free Markdown renderer for the subset these records use:
// ATX headings, paragraphs, bullet/ordered/task lists, GFM tables, fenced code,
// block quotes, rules, and inline code, bold, italic and links. HTML in the
// source is escaped, never passed through; HTML comments are dropped.

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

/** Lower-case, ASCII, hyphenated id for a heading. */
export function slugify(text) {
  return String(text)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[`*_[\]()]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Strip inline Markdown to plain text (for summaries, titles, ids). */
export function plainText(md) {
  return String(md)
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/(^|[^\w*])\*(?!\s)(.+?)\*(?!\w)/g, "$1$2")
    .replace(/(^|\W)_(?!_)(.+?)_(?!\w)/g, "$1$2")
    .trim();
}

function safeHref(href) {
  const h = href.trim();
  if (/^(https?:|mailto:|#|\.{0,2}\/|[\w.-]+(\/|\.|#|$))/i.test(h) && !/^\s*(javascript|data|vbscript):/i.test(h)) return h;
  return "#";
}

/**
 * Render inline Markdown. `opts.link(href)` may rewrite link targets.
 */
export function inline(src, opts = {}) {
  const parts = String(src).split(/(`[^`]+`)/g);
  return parts
    .map((part, i) => {
      if (i % 2 === 1) return `<code>${escapeHtml(part.slice(1, -1))}</code>`;
      let s = escapeHtml(part);
      s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, href) => {
        const raw = href.replace(/&amp;/g, "&");
        const target = safeHref(opts.link ? opts.link(raw) : raw);
        const ext = /^https?:/i.test(target) ? ' rel="noopener"' : "";
        return `<a href="${escapeHtml(target)}"${ext}>${text}</a>`;
      });
      s = s.replace(/\*\*(?!\s)(.+?)\*\*/g, "<strong>$1</strong>");
      s = s.replace(/(^|[^\w*])\*(?!\s)(.+?)\*(?!\w)/g, "$1<em>$2</em>");
      s = s.replace(/(^|[^\w])_(?![_\s])(.+?)_(?!\w)/g, "$1<em>$2</em>");
      return s;
    })
    .join("");
}

const splitRow = (line) => {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  return s.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
};
const isTableSep = (line) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);

/**
 * Parse Markdown into a flat list of blocks:
 * { type: "heading", level, text } | { type: "paragraph", text } |
 * { type: "list", ordered, start, items: [{ text, task: null|true|false }] } |
 * { type: "table", head: [], rows: [[]] } | { type: "code", lang, text } |
 * { type: "quote", text } | { type: "rule" }
 */
export function parseBlocks(md) {
  const lines = String(md).replace(/\r\n?/g, "\n").replace(/<!--[\s\S]*?-->/g, "").split("\n");
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*$/.test(line)) { i++; continue; }

    const fence = line.match(/^\s*(```|~~~)\s*([\w-]*)\s*$/);
    if (fence) {
      const body = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) body.push(lines[i++]);
      i++;
      blocks.push({ type: "code", lang: fence[2] || "", text: body.join("\n") });
      continue;
    }

    const h = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (h) { blocks.push({ type: "heading", level: h[1].length, text: h[2] }); i++; continue; }

    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { blocks.push({ type: "rule" }); i++; continue; }

    if (line.includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const head = splitRow(line);
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim() !== "") rows.push(splitRow(lines[i++]));
      blocks.push({ type: "table", head, rows });
      continue;
    }

    if (/^\s*>/.test(line)) {
      const body = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ""));
      blocks.push({ type: "quote", text: body.join("\n") });
      continue;
    }

    const li = line.match(/^(\s*)([-*+]|(\d+)[.)])\s+(.*)$/);
    if (li) {
      const ordered = Boolean(li[3]);
      const items = [];
      while (i < lines.length) {
        const m = lines[i].match(/^(\s*)([-*+]|(\d+)[.)])\s+(.*)$/);
        if (m && Boolean(m[3]) === ordered) {
          let text = m[4];
          let task = null;
          const t = text.match(/^\[( |x|X)\]\s*(.*)$/);
          if (t) { task = t[1] !== " "; text = t[2]; }
          items.push({ text, task });
          i++;
        } else if (items.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*+]|\d+[.)])\s/.test(lines[i])) {
          items[items.length - 1].text += "\n" + lines[i].trim();
          i++;
        } else break;
      }
      blocks.push({ type: "list", ordered, start: ordered ? Number(li[3]) : 1, items });
      continue;
    }

    const para = [];
    while (
      i < lines.length &&
      !/^\s*$/.test(lines[i]) &&
      !/^#{1,6}\s/.test(lines[i]) &&
      !/^\s*([-*+]|\d+[.)])\s+/.test(lines[i]) &&
      !/^\s*(```|~~~)/.test(lines[i]) &&
      !/^\s*>/.test(lines[i]) &&
      !(lines[i].includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1]))
    ) para.push(lines[i++]);
    blocks.push({ type: "paragraph", text: para.join("\n") });
  }
  return blocks;
}

/** Inline text with Markdown hard breaks (two trailing spaces) honoured. */
function inlineLines(text, opts) {
  return text
    .split("\n")
    .map((l, j, all) => inline(l.replace(/\s+$/, ""), opts) + (j < all.length - 1 ? (/ {2,}$/.test(l) ? "<br>\n" : "\n") : ""))
    .join("");
}

/** Render one block to HTML. */
export function renderBlock(b, opts = {}) {
  switch (b.type) {
    case "heading": {
      const id = slugify(plainText(b.text));
      return `<h${b.level} id="${id}">${inline(b.text, opts)}</h${b.level}>`;
    }
    case "paragraph":
      return `<p>${inlineLines(b.text, opts)}</p>`;
    case "list": {
      const tag = b.ordered ? "ol" : "ul";
      const start = b.ordered && b.start !== 1 ? ` start="${b.start}"` : "";
      const cls = b.items.some((it) => it.task !== null) ? ' class="tasks"' : "";
      const items = b.items
        .map((it) => {
          const box = it.task === null ? "" : `<span class="box${it.task ? " on" : ""}" aria-hidden="true"></span><span class="sr">${it.task ? "Done: " : "To do: "}</span>`;
          return `<li>${box}${inlineLines(it.text, opts)}</li>`;
        })
        .join("\n");
      return `<${tag}${start}${cls}>\n${items}\n</${tag}>`;
    }
    case "table": {
      const th = b.head.map((c) => `<th scope="col">${inline(c, opts)}</th>`).join("");
      const rows = b.rows.map((r) => `<tr>${b.head.map((_, k) => `<td>${inline(r[k] ?? "", opts)}</td>`).join("")}</tr>`).join("\n");
      return `<div class="table-wrap"><table>\n<thead><tr>${th}</tr></thead>\n<tbody>\n${rows}\n</tbody>\n</table></div>`;
    }
    case "code":
      return `<pre><code${b.lang ? ` class="language-${escapeHtml(b.lang)}"` : ""}>${escapeHtml(b.text)}</code></pre>`;
    case "quote":
      return `<blockquote>${render(b.text, opts)}</blockquote>`;
    case "rule":
      return "<hr>";
    default:
      return "";
  }
}

/** Render Markdown to HTML. */
export function render(md, opts = {}) {
  return parseBlocks(md).map((b) => renderBlock(b, opts)).join("\n");
}
