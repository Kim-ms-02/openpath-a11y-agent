// Playwright basics for the runner: keyboard input, focus reading, style reading, screenshots.
// Deliberately no click / mouse / coordinate API (CLAUDE.md design principle 3).
import { chromium, type Browser, type CDPSession, type Page } from "playwright";
import type { StyleSnapshot } from "../src/lib/measure/signals.ts";
import { toPlaywrightKey } from "./keys.ts";

export const VIEWPORT = { width: 1280, height: 800 };

export async function launchBrowser(): Promise<Browser> {
  return chromium.launch({ headless: true });
}

export async function newPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ viewport: VIEWPORT, locale: "ko-KR" });
  return context.newPage();
}

/** Wait until navigation and screen changes have stopped (agent.md guard: observe only after settling). */
export async function waitForSettle(page: Page, opts: { quietMs?: number; maxMs?: number } = {}): Promise<void> {
  const quietMs = opts.quietMs ?? 250;
  const maxMs = opts.maxMs ?? 3000;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.waitForLoadState("load", { timeout: maxMs });
      await page.waitForLoadState("networkidle", { timeout: maxMs }).catch(() => undefined);
      await page.evaluate(
        ({ quietMs, maxMs }) =>
          new Promise<void>((resolve) => {
            let timer: ReturnType<typeof setTimeout>;
            const finish = () => {
              observer.disconnect();
              resolve();
            };
            const observer = new MutationObserver(() => {
              clearTimeout(timer);
              timer = setTimeout(finish, quietMs);
            });
            observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
            timer = setTimeout(finish, quietMs);
            setTimeout(finish, maxMs);
          }),
        { quietMs, maxMs },
      );
      return;
    } catch (err) {
      // A navigation started while we were waiting: wait for the new page instead.
      if (!String(err).includes("Execution context was destroyed")) throw err;
    }
  }
}

export async function pressKey(page: Page, key: string): Promise<void> {
  const pwKey = toPlaywrightKey(key);
  if (pwKey === null) throw new Error(`허용되지 않은 키입니다: ${key}`);
  await page.keyboard.press(pwKey);
  await page.waitForTimeout(100); // let a key-triggered navigation start before settling
  await waitForSettle(page);
}

/** Type into the focused text field (agent.md type_text). Allowed values are checked by guard.ts (v0.2). */
export async function typeText(page: Page, text: string): Promise<void> {
  const editable = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el) return false;
    if (el.isContentEditable || el.tagName === "TEXTAREA") return true;
    if (el.tagName !== "INPUT") return false;
    const type = (el as HTMLInputElement).type;
    return ["text", "search", "email", "password", "tel", "url", "number"].includes(type);
  });
  if (!editable) throw new Error("포커스가 글자를 입력할 수 있는 입력칸에 있지 않습니다");
  await page.keyboard.type(text);
  await waitForSettle(page);
}

export type FocusInfo = {
  /** false when focus is on the page body or outside the page (e.g. the browser address bar). */
  inPage: boolean;
  role: string | null;
  name: string | null;
  states: Record<string, string | boolean>;
  tag: string | null;
  text: string | null;
  /** Page coordinates (scroll-independent). */
  rect: { x: number; y: number; width: number; height: number } | null;
  inDialog: boolean;
  url: string;
  /** Stored in the run record only; never sent to Claude. */
  recordOnly: { dataK: string | null };
};

const cdpSessions = new WeakMap<Page, Promise<CDPSession>>();
function cdpFor(page: Page): Promise<CDPSession> {
  let s = cdpSessions.get(page);
  if (!s) {
    s = page
      .context()
      .newCDPSession(page)
      .then(async (cdp) => {
        await cdp.send("DOM.enable");
        await cdp.send("Accessibility.enable");
        return cdp;
      });
    cdpSessions.set(page, s);
  }
  return s;
}

const STATE_PROPS = new Set(["focused", "disabled", "expanded", "checked", "selected", "pressed", "required", "invalid", "modal"]);

export async function readFocus(page: Page): Promise<FocusInfo> {
  const dom = await page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body || el === document.documentElement) return null;
    const r = el.getBoundingClientRect();
    return {
      tag: el.tagName.toLowerCase(),
      text: (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 80),
      rect: { x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height },
      inDialog: el.closest('[role="dialog"], [role="alertdialog"], dialog') !== null,
      dataK: el.getAttribute("data-k"),
    };
  });
  const url = page.url();
  if (!dom) {
    return { inPage: false, role: null, name: null, states: {}, tag: null, text: null, rect: null, inDialog: false, url, recordOnly: { dataK: null } };
  }

  // Role and accessible name come from Chromium's own accessibility tree.
  const cdp = await cdpFor(page);
  let role: string | null = null;
  let name: string | null = null;
  const states: Record<string, string | boolean> = {};
  const { result } = await cdp.send("Runtime.evaluate", { expression: "document.activeElement" });
  if (result.objectId) {
    const { node } = await cdp.send("DOM.describeNode", { objectId: result.objectId });
    const { nodes } = await cdp.send("Accessibility.getPartialAXTree", {
      backendNodeId: node.backendNodeId,
      fetchRelatives: false,
    });
    const ax = nodes[0];
    role = (ax?.role?.value as string | undefined) ?? null;
    name = (ax?.name?.value as string | undefined) ?? null;
    for (const p of ax?.properties ?? []) {
      if (STATE_PROPS.has(p.name)) states[p.name] = p.value.value as string | boolean;
    }
    await cdp.send("Runtime.releaseObject", { objectId: result.objectId });
  }
  return {
    inPage: true,
    role,
    name,
    states,
    tag: dom.tag,
    text: dom.text,
    rect: dom.rect,
    inDialog: dom.inDialog,
    url,
    recordOnly: { dataK: dom.dataK },
  };
}

export type { StyleSnapshot };

/** Computed style of the focused element (input for the focus-visible signal), or null. */
export async function focusStyle(page: Page): Promise<StyleSnapshot | null> {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body || el === document.documentElement) return null;
    const s = getComputedStyle(el);
    return {
      outlineStyle: s.outlineStyle,
      outlineWidth: s.outlineWidth,
      outlineColor: s.outlineColor,
      outlineOffset: s.outlineOffset,
      boxShadow: s.boxShadow,
      backgroundColor: s.backgroundColor,
      borderColor: s.borderTopColor,
      borderWidth: s.borderTopWidth,
      color: s.color,
      textDecorationLine: s.textDecorationLine,
    };
  });
}

export async function screenshotPage(page: Page, file: string): Promise<void> {
  await page.screenshot({ path: file });
}

/** Screenshot of the area around the focused element (padding in CSS px). false if nothing is focused. */
export async function screenshotFocus(page: Page, file: string, padding = 16): Promise<boolean> {
  const f = await readFocus(page);
  if (!f.inPage || !f.rect || f.rect.width === 0 || f.rect.height === 0) return false;
  const size = await page.evaluate(() => ({
    w: document.documentElement.scrollWidth,
    h: document.documentElement.scrollHeight,
  }));
  const x = Math.max(0, f.rect.x - padding);
  const y = Math.max(0, f.rect.y - padding);
  const clip = {
    x,
    y,
    width: Math.min(size.w - x, f.rect.width + padding * 2),
    height: Math.min(size.h - y, f.rect.height + padding * 2),
  };
  await page.screenshot({ path: file, clip, fullPage: true });
  return true;
}
