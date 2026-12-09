// Short element numbers (p2-e12) and unique locations (agent.md "요소 번호와 고유 위치").
// Pure bookkeeping: the page scan (runner/scan.ts) supplies candidates in document order.

export type ElementKind = "tabbable" | "image" | "input" | "clickable" | "heading" | "text" | "group";

export type Candidate = {
  selector: string;
  kinds: ElementKind[];
  tag: string;
  role: string | null;
  text: string;
  /** Lab scoring key; kept for the run record only, never sent to Claude. */
  dataK: string | null;
  rect: { x: number; y: number; width: number; height: number };
};

export type ElementEntry = Candidate & { id: string };

type PageEntry = {
  index: number;
  key: string;
  nextElement: number;
  bySelector: Map<string, ElementEntry>;
};

export type Registry = { pages: PageEntry[] };

export type UniqueLocation =
  | {
      kind: "element";
      id: string;
      url: string;
      selector: string;
      text: string;
      recordOnly: { dataK: string | null };
    }
  | { kind: "page"; url: string };

const TEXT_LIMIT = 30;
const ID_PATTERN = /^p(\d+)-e(\d+)$/;

export function createRegistry(): Registry {
  return { pages: [] };
}

/** Same page = same origin + path + query; the hash is ignored. */
export function pageKey(url: string): string {
  const u = new URL(url);
  u.hash = "";
  return u.toString();
}

function pageFor(reg: Registry, url: string): PageEntry {
  const key = pageKey(url);
  let page = reg.pages.find((p) => p.key === key);
  if (!page) {
    page = { index: reg.pages.length + 1, key, nextElement: 1, bySelector: new Map() };
    reg.pages.push(page);
  }
  return page;
}

/**
 * Record a scan of the page at `url`. Known elements keep their numbers; new ones get the next
 * number. Numbers of elements that disappeared are never reused.
 */
export function registerScan(
  reg: Registry,
  url: string,
  candidates: Candidate[],
): { pageId: string; elements: ElementEntry[]; added: ElementEntry[] } {
  const page = pageFor(reg, url);
  const elements: ElementEntry[] = [];
  const added: ElementEntry[] = [];
  for (const c of candidates) {
    const known = page.bySelector.get(c.selector);
    if (known) {
      Object.assign(known, c, { id: known.id });
      elements.push(known);
    } else {
      const entry: ElementEntry = { ...c, id: `p${page.index}-e${page.nextElement++}` };
      page.bySelector.set(c.selector, entry);
      elements.push(entry);
      added.push(entry);
    }
  }
  return { pageId: `p${page.index}`, elements, added };
}

export function idOf(reg: Registry, url: string, selector: string): string | null {
  const key = pageKey(url);
  return reg.pages.find((p) => p.key === key)?.bySelector.get(selector)?.id ?? null;
}

export function lookup(reg: Registry, id: string): (ElementEntry & { url: string }) | null {
  const m = ID_PATTERN.exec(id);
  if (!m) return null;
  const page = reg.pages[Number(m[1]) - 1];
  if (!page) return null;
  for (const e of page.bySelector.values()) if (e.id === id) return { ...e, url: page.key };
  return null;
}

/** Unique location stored with report_issue / propose_fix. `target` is an element id or "page". */
export function locate(
  reg: Registry,
  target: string,
  currentUrl?: string,
): { ok: true; location: UniqueLocation } | { ok: false; error: "없는 요소" } {
  if (target === "page" && currentUrl) return { ok: true, location: { kind: "page", url: pageKey(currentUrl) } };
  const e = lookup(reg, target);
  if (!e) return { ok: false, error: "없는 요소" };
  return {
    ok: true,
    location: {
      kind: "element",
      id: e.id,
      url: e.url,
      selector: e.selector,
      text: e.text.slice(0, TEXT_LIMIT),
      recordOnly: { dataK: e.dataK },
    },
  };
}
