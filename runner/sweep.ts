// Runs the one-round sweep in the browser (agent.md "한 바퀴 점검"). Not counted as agent input.
import type { Page } from "playwright";
import { computeSignals, recordPress, startSweep, type PageSignals } from "../src/lib/measure/sweep.ts";
import { focusVisibleSignal, type Rect, type StyleSnapshot, type Sweep } from "../src/lib/measure/signals.ts";
import { focusStyle, pressKey, readFocus, waitForSettle } from "./browser.ts";
import type { Candidate } from "./elementRegistry.ts";
import { changedPixelRatio } from "./pixelDiff.ts";
import { focusedSelector, scanPage } from "./scan.ts";

/** Area around an element compared for the focus-visible screenshot check (CSS px). */
export const SHOT_PADDING = 16;

export type SweepStepDetail = { selector: string; role: string | null; name: string | null };

export type SweepResult = {
  sweep: Sweep;
  dialogSelector: string | null;
  candidates: Candidate[];
  details: SweepStepDetail[];
  unfocusedStyles: Record<string, StyleSnapshot>;
  focusedStyles: Record<string, StyleSnapshot>;
  /** Only for elements whose style did not change on focus. */
  pixelDiffRatios: Record<string, number>;
  signals: PageSignals;
};

function isDialog(c: Candidate): boolean {
  return c.tag === "dialog" || c.role === "dialog" || c.role === "alertdialog";
}

/** Move the sequential-focus starting point to the very start of the page, with nothing focused. */
async function moveToPageStart(page: Page): Promise<void> {
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    const marker = document.createElement("span");
    marker.tabIndex = -1;
    document.body.prepend(marker);
    marker.focus();
    marker.remove();
  });
}

async function focusFirstIn(page: Page, selector: string): Promise<void> {
  await page.evaluate((sel) => {
    const root = document.querySelector(sel);
    const first = root?.querySelector<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    first?.focus();
  }, selector);
}

/** Computed styles of elements while none of them has focus. */
async function unfocusedStylesOf(page: Page, selectors: string[]): Promise<Record<string, StyleSnapshot>> {
  return page.evaluate((sels) => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    const out: Record<string, unknown> = {};
    for (const sel of sels) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const s = getComputedStyle(el);
      out[sel] = {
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
    }
    return out as Record<string, StyleSnapshot>;
  }, selectors);
}

async function shotAround(page: Page, rect: Rect): Promise<Buffer> {
  const size = await page.evaluate(() => ({
    w: document.documentElement.scrollWidth,
    h: document.documentElement.scrollHeight,
  }));
  const x = Math.max(0, Math.floor(rect.x - SHOT_PADDING));
  const y = Math.max(0, Math.floor(rect.y - SHOT_PADDING));
  const clip = {
    x,
    y,
    width: Math.min(size.w - x, Math.ceil(rect.width + SHOT_PADDING * 2)),
    height: Math.min(size.h - y, Math.ceil(rect.height + SHOT_PADDING * 2)),
  };
  return page.screenshot({ clip, fullPage: true, caret: "hide", animations: "disabled" });
}

export async function runSweep(page: Page): Promise<SweepResult> {
  await waitForSettle(page);
  const url = page.url();
  const candidates = await scanPage(page);
  const dialogSelector = candidates.find(isDialog)?.selector ?? null;
  const unfocusedStyles = await unfocusedStylesOf(
    page,
    candidates.filter((c) => c.kinds.includes("tabbable")).map((c) => c.selector),
  );

  if (dialogSelector) await focusFirstIn(page, dialogSelector);
  else await moveToPageStart(page);
  const startSelector = dialogSelector ? await focusedSelector(page) : null;

  let state = startSweep(url, dialogSelector !== null, startSelector);
  const focusedStyles: Record<string, StyleSnapshot> = {};
  const focusedShots = new Map<string, { rect: Rect; shot: Buffer }>();
  const details: SweepStepDetail[] = [];
  while (!state.done) {
    await pressKey(page, "Tab");
    if (page.url() !== url) throw new Error(`한 바퀴 점검 중 페이지가 바뀌었습니다: ${page.url()}`);
    const f = await readFocus(page);
    const selector = f.inPage ? await focusedSelector(page) : null;
    const before = state.sweep.steps.length;
    state = recordPress(state, { inPage: f.inPage, selector, rect: f.rect, inDialog: f.inDialog });
    if (selector && state.sweep.steps.length > before) {
      details.push({ selector, role: f.role, name: f.name });
      if (!focusedStyles[selector]) {
        const s = await focusStyle(page);
        if (s) focusedStyles[selector] = s;
        const before = unfocusedStyles[selector];
        // No visible style change: keep a screenshot of the focused area to compare later.
        if (s && before && f.rect && focusVisibleSignal({ before, after: s }).result === "needs_screenshot") {
          focusedShots.set(selector, { rect: f.rect, shot: await shotAround(page, f.rect) });
        }
      }
    }
  }

  // Same areas with nothing focused.
  const pixelDiffRatios: Record<string, number> = {};
  if (focusedShots.size > 0) {
    await moveToPageStart(page);
    await waitForSettle(page);
    for (const [selector, { rect, shot }] of focusedShots) {
      pixelDiffRatios[selector] = await changedPixelRatio(page, await shotAround(page, rect), shot);
    }
  }

  // Put focus back where the agent starts: the page start, or the popup's first element.
  if (dialogSelector) await focusFirstIn(page, dialogSelector);
  else await moveToPageStart(page);

  const signals = computeSignals({
    sweep: state.sweep,
    candidates,
    dialogSelector,
    unfocusedStyles,
    focusedStyles,
    pixelDiffRatios,
  });
  return { sweep: state.sweep, dialogSelector, candidates, details, unfocusedStyles, focusedStyles, pixelDiffRatios, signals };
}
