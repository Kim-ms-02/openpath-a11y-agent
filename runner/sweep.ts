// Runs the one-round sweep in the browser (agent.md "한 바퀴 점검"). Not counted as agent input.
import type { Page } from "playwright";
import { computeSignals, recordPress, startSweep, type PageSignals } from "../src/lib/measure/sweep.ts";
import type { StyleSnapshot, Sweep } from "../src/lib/measure/signals.ts";
import { focusStyle, pressKey, readFocus, waitForSettle } from "./browser.ts";
import type { Candidate } from "./elementRegistry.ts";
import { focusedSelector, scanPage } from "./scan.ts";

export type SweepStepDetail = { selector: string; role: string | null; name: string | null };

export type SweepResult = {
  sweep: Sweep;
  dialogSelector: string | null;
  candidates: Candidate[];
  details: SweepStepDetail[];
  unfocusedStyles: Record<string, StyleSnapshot>;
  focusedStyles: Record<string, StyleSnapshot>;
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
      }
    }
  }

  // Put focus back where the agent starts: the page start, or the popup's first element.
  if (dialogSelector) await focusFirstIn(page, dialogSelector);
  else await moveToPageStart(page);

  const signals = computeSignals({ sweep: state.sweep, candidates, dialogSelector, unfocusedStyles, focusedStyles });
  return { sweep: state.sweep, dialogSelector, candidates, details, unfocusedStyles, focusedStyles, signals };
}
