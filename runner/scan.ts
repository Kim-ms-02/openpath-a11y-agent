// Collects the elements that get short numbers (agent.md "요소 번호와 고유 위치") from the live page.
import type { Page } from "playwright";
import type { Candidate } from "./elementRegistry.ts";

export const MAX_CANDIDATES = 400;

type Mode = { mode: "scan"; max: number } | { mode: "focus" };

// Runs inside the page. Kept as one self-contained function so the selector rules used for
// scanning and for the focused element are exactly the same.
function inPage(arg: Mode): unknown {
  const css = (s: string) => CSS.escape(s);

  function selectorOf(el: Element): string {
    const parts: string[] = [];
    let node: Element | null = el;
    while (node && node !== document.documentElement) {
      if (node.id && document.querySelectorAll(`#${css(node.id)}`).length === 1) {
        parts.unshift(`#${css(node.id)}`);
        return parts.join(" > ");
      }
      const tag = node.tagName.toLowerCase();
      const parent: Element | null = node.parentElement;
      if (!parent) break;
      // Always include the position, so removing a later sibling (a closed popup) keeps it stable.
      const same = Array.from(parent.children).filter((c) => c.tagName === node!.tagName);
      parts.unshift(`${tag}:nth-of-type(${same.indexOf(node) + 1})`);
      node = parent;
    }
    parts.unshift("html");
    return parts.join(" > ");
  }

  if (arg.mode === "focus") {
    const el = document.activeElement;
    if (!el || el === document.body || el === document.documentElement) return null;
    return selectorOf(el);
  }

  // Exposed to assistive technology: not display:none / visibility:hidden / aria-hidden / inert.
  function exposed(el: Element): boolean {
    for (let n: Element | null = el; n; n = n.parentElement) {
      if (n.getAttribute("aria-hidden") === "true" || n.hasAttribute("inert")) return false;
      const s = getComputedStyle(n);
      if (s.display === "none") return false;
    }
    return getComputedStyle(el).visibility !== "hidden";
  }

  const GROUP_TAGS = new Set(["form", "dialog", "ul", "ol", "dl", "fieldset", "table"]);
  const GROUP_ROLES = new Set(["dialog", "alertdialog", "list", "listbox", "menu", "menubar", "tablist", "radiogroup", "group", "grid", "tree", "form"]);
  const TEXT_TAGS = new Set(["p", "li", "label", "legend", "dt", "dd", "td", "th", "caption", "figcaption", "blockquote"]);
  const INPUT_TAGS = new Set(["input", "select", "textarea"]);

  function isTabbable(el: Element): boolean {
    const h = el as HTMLElement;
    if (h.tabIndex < 0) return false;
    if ((h as HTMLButtonElement).disabled) return false;
    if (el.tagName === "INPUT" && (el as HTMLInputElement).type === "hidden") return false;
    const natural = el.matches("a[href], area[href], button, input, select, textarea, summary, iframe, [contenteditable='true']");
    return natural || el.hasAttribute("tabindex");
  }

  function hasOwnText(el: Element): boolean {
    for (const c of Array.from(el.childNodes)) if (c.nodeType === Node.TEXT_NODE && c.textContent!.trim() !== "") return true;
    return false;
  }

  const out: unknown[] = [];
  const all = Array.from(document.body.querySelectorAll("*"));
  for (const el of all) {
    if (out.length >= arg.max) break;
    if (["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(el.tagName)) continue;
    if (!exposed(el)) continue;
    const tag = el.tagName.toLowerCase();
    const role = el.getAttribute("role");
    const kinds: string[] = [];
    if (isTabbable(el)) kinds.push("tabbable");
    if (tag === "img" || role === "img" || (tag === "svg" && role === "img")) kinds.push("image");
    if (INPUT_TAGS.has(tag) && (el as HTMLInputElement).type !== "hidden") kinds.push("input");
    const cursor = getComputedStyle(el).cursor;
    const parentCursor = el.parentElement ? getComputedStyle(el.parentElement).cursor : "auto";
    if (cursor === "pointer" && parentCursor !== "pointer") kinds.push("clickable");
    if (/^h[1-6]$/.test(tag) || role === "heading") kinds.push("heading");
    else if (TEXT_TAGS.has(tag) || hasOwnText(el)) kinds.push("text");
    if (GROUP_TAGS.has(tag) || (role !== null && GROUP_ROLES.has(role))) kinds.push("group");
    if (kinds.length === 0) continue;
    const r = el.getBoundingClientRect();
    out.push({
      selector: selectorOf(el),
      kinds,
      tag,
      role,
      text: (el.getAttribute("aria-label") || el.getAttribute("alt") || el.textContent || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 80),
      dataK: el.getAttribute("data-k"),
      rect: { x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height },
    });
  }
  return out;
}

/** Candidates in document order. */
export async function scanPage(page: Page, max = MAX_CANDIDATES): Promise<Candidate[]> {
  const arg: Mode = { mode: "scan", max };
  return (await page.evaluate(inPage, arg)) as Candidate[];
}

/** Selector of the focused element (same rules as scanPage), or null if nothing in the page has focus. */
export async function focusedSelector(page: Page): Promise<string | null> {
  const arg: Mode = { mode: "focus" };
  return (await page.evaluate(inPage, arg)) as string | null;
}

/** How many elements a selector matches (1 means it is a unique location). */
export async function resolveSelector(page: Page, selector: string): Promise<number> {
  return page.evaluate((s) => document.querySelectorAll(s).length, selector);
}
