import { test } from "node:test";
import assert from "node:assert/strict";
import { inline, parseBlocks, plainText, render, slugify } from "../scripts/md.mjs";

test("escapes HTML instead of passing it through", () => {
  assert.equal(render("<script>alert(1)</script>"), "<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>");
  assert.equal(inline("a `<b>` c"), "a <code>&lt;b&gt;</code> c");
});

test("renders bold, italics, code and links", () => {
  assert.equal(inline("**bold** and *it* and `x*y*z`"), "<strong>bold</strong> and <em>it</em> and <code>x*y*z</code>");
  assert.equal(inline("[site](https://example.com)"), '<a href="https://example.com" rel="noopener">site</a>');
  assert.equal(inline("[x](javascript:alert)"), '<a href="#">x</a>');
  assert.equal(inline("a snake_case_name stays"), "a snake_case_name stays");
});

test("link targets can be rewritten", () => {
  assert.equal(inline("[n](adr/0001-x.md)", { link: () => "adr/0001-x.html" }), '<a href="adr/0001-x.html">n</a>');
});

test("parses lists, numbered lists, tasks and tables", () => {
  const blocks = parseBlocks("- a\n- b\n\n1. one\n2. two\n\n- [ ] todo\n- [x] done\n\n| A | B |\n|---|---|\n| 1 | |\n");
  assert.deepEqual(blocks.map((b) => b.type), ["list", "list", "list", "table"]);
  assert.equal(blocks[1].ordered, true);
  assert.deepEqual(blocks[2].items.map((i) => i.task), [false, true]);
  assert.deepEqual(blocks[3].rows, [["1", ""]]);
});

test("drops HTML comments", () => {
  assert.equal(render("## Alternatives <!-- optional -->"), '<h2 id="alternatives">Alternatives</h2>');
});

test("slugs and plain text", () => {
  assert.equal(slugify("What we will watch"), "what-we-will-watch");
  assert.equal(plainText("**Version** [x](y) `z`"), "Version x z");
});
