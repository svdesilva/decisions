// decisions: theme toggle, section highlighting, and copying the template.
const $ = (id) => document.getElementById(id);

/* Theme: dark unless the visitor chose light. */
const theme = $("theme");
const syncTheme = () => {
  const dark = document.documentElement.dataset.theme !== "light";
  theme.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  // The page theme is explicit (dark unless the visitor chose light), so both media variants follow it.
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.content = dark ? "#0d0c0b" : "#f4f2ec";
};
theme.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem("decisions-theme", next);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
  syncTheme();
});
syncTheme();

/* Toast */
let toastTimer;
function toast(message) {
  const el = $("toast");
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2400);
}

/* Template: copy and download the Markdown source. */
const source = $("template-source");
if (source) {
  const text = source.textContent;
  $("copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast("Template copied as Markdown");
    } catch {
      const range = document.createRange();
      range.selectNodeContents(source);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      toast("Selected. Press Ctrl+C or ⌘C to copy");
    }
  });
  $("download").addEventListener("click", () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "adr-XXXX-title.md" });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Downloaded adr-XXXX-title.md");
  });
}

/* Record pages: mark the section being read in the contents list. */
const tocLinks = [...document.querySelectorAll(".toc li a")];
if (tocLinks.length && "IntersectionObserver" in window) {
  const byId = new Map(tocLinks.map((a) => [a.hash.slice(1), a]));
  const seen = new Set();
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) (e.isIntersecting ? seen.add : seen.delete).call(seen, e.target.id);
      const current = [...byId.keys()].find((id) => seen.has(id));
      if (current) for (const [id, a] of byId) a.classList.toggle("on", id === current);
    },
    { rootMargin: "0px 0px -55% 0px" },
  );
  for (const id of byId.keys()) {
    const el = document.getElementById(id);
    if (el) io.observe(el);
  }
}
