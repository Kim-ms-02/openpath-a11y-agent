// Signals computed from the sweep record (agent.md "측정 기준"). Pure functions.
// The agent sees these signals and decides whether to confirm a problem; it never changes them.
import { MEASURE } from "./config.ts";

export type Rect = { x: number; y: number; width: number; height: number };
export type SweepStep = { selector: string; rect: Rect; inDialog: boolean };

/** One sweep of a page (or of an open popup). Steps outside the page (address bar) are not recorded. */
export type Sweep = {
  url: string;
  dialogOpen: boolean;
  presses: number;
  wrapped: boolean;
  /** Element focused when the sweep began (a popup's first element); null for a page sweep. */
  startSelector?: string | null;
  steps: SweepStep[];
};

// --- 갇힘 의심 -----------------------------------------------------------------------------

/** On when a popup is open and focus never left it during the full popup sweep. Only a suspicion. */
export function trapSuspected(sweep: Sweep): boolean {
  return (
    sweep.dialogOpen &&
    sweep.presses >= MEASURE.popupSweepPresses.value &&
    sweep.steps.length > 0 &&
    sweep.steps.every((s) => s.inDialog)
  );
}

// --- 이동 순서 튐 ---------------------------------------------------------------------------

export type Jump = { from: string; to: string; kind: "up" | "left_same_row" };

function sameRow(a: Rect, b: Rect): boolean {
  const overlap = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return overlap >= MEASURE.sameRowOverlap.value * Math.min(a.height, b.height);
}

export function orderJumps(sweep: Sweep): { count: number; signal: boolean; jumps: Jump[] } {
  const jumps: Jump[] = [];
  const first = sweep.startSelector ?? sweep.steps[0]?.selector;
  const seen = new Set<string>([sweep.steps[0]?.selector ?? ""]);
  for (let i = 1; i < sweep.steps.length; i++) {
    const a = sweep.steps[i - 1];
    const b = sweep.steps[i];
    const revisit = seen.has(b.selector);
    seen.add(b.selector);
    // Wrap from the last element back to the first, or a later lap (popup sweeps keep pressing).
    if (b.selector === first || revisit) continue;
    if (a.inDialog !== b.inDialog) continue; // entering or leaving a popup
    if (sameRow(a.rect, b.rect)) {
      const ax = a.rect.x + a.rect.width / 2;
      const bx = b.rect.x + b.rect.width / 2;
      if (bx < ax - MEASURE.leftJumpMinPx.value) jumps.push({ from: a.selector, to: b.selector, kind: "left_same_row" });
    } else if (b.rect.y + b.rect.height <= a.rect.y && a.rect.y - b.rect.y > MEASURE.upJumpMinPx.value) {
      jumps.push({ from: a.selector, to: b.selector, kind: "up" });
    }
    // Moving down (including a line wrap to the next row's first cell) is never counted.
  }
  return { count: jumps.length, signal: jumps.length >= MEASURE.orderJumpSignalMin.value, jumps };
}

// --- 도달 못 함 -----------------------------------------------------------------------------

/** Clickable-looking elements that focus never reached in the sweep (selectors, document order). */
export function unreachable(
  candidates: { selector: string; kinds: string[] }[],
  sweep: Sweep,
  opts: { withinSelector?: string } = {},
): string[] {
  const reached = new Set(sweep.steps.map((s) => s.selector));
  const within = opts.withinSelector;
  return candidates
    .filter((c) => c.kinds.includes("clickable"))
    .filter((c) => !within || c.selector === within || c.selector.startsWith(`${within} > `))
    .filter((c) => !reached.has(c.selector))
    .map((c) => c.selector);
}

// --- 포커스 표시 없음 -----------------------------------------------------------------------

export type StyleSnapshot = {
  outlineStyle: string;
  outlineWidth: string;
  outlineColor: string;
  outlineOffset: string;
  boxShadow: string;
  backgroundColor: string;
  borderColor: string;
  borderWidth: string;
  color: string;
  textDecorationLine: string;
};

function visibleParts(s: StyleSnapshot): Record<string, string> {
  const noOutline = s.outlineStyle === "none" || parseFloat(s.outlineWidth) === 0;
  const noBorder = parseFloat(s.borderWidth) === 0;
  return {
    outline: noOutline ? "none" : `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} ${s.outlineOffset}`,
    boxShadow: s.boxShadow,
    background: s.backgroundColor,
    border: noBorder ? "none" : `${s.borderWidth} ${s.borderColor}`,
    color: s.color,
    textDecoration: s.textDecorationLine,
  };
}

export type FocusVisibleResult = {
  result: "visible" | "not_visible" | "needs_screenshot";
  /** Which visible style parts changed between unfocused and focused. */
  changed: string[];
};

/**
 * Compare the element's style before and after it gets focus. If nothing visible changed,
 * the caller compares screenshots around the element and passes the changed-pixel ratio.
 */
export function focusVisibleSignal(input: {
  before: StyleSnapshot;
  after: StyleSnapshot;
  pixelDiffRatio?: number;
}): FocusVisibleResult {
  const b = visibleParts(input.before);
  const a = visibleParts(input.after);
  const changed = Object.keys(a).filter((k) => a[k] !== b[k]);
  if (changed.length > 0) return { result: "visible", changed };
  if (input.pixelDiffRatio === undefined) return { result: "needs_screenshot", changed };
  return {
    result: input.pixelDiffRatio >= MEASURE.focusPixelDiffMin.value ? "visible" : "not_visible",
    changed,
  };
}

// --- 색 대비 --------------------------------------------------------------------------------

type AxeLike = { violations: { id: string; nodes: { target: unknown[] }[] }[] };

/** axe-core color-contrast results as they are (element targets). */
export function contrastFromAxe(axe: AxeLike): string[] {
  return axe.violations
    .filter((v) => v.id === "color-contrast")
    .flatMap((v) => v.nodes.map((n) => n.target.map(String).join(" ")));
}

// --- 가짜 버튼 후보 (주 기준) ------------------------------------------------------------------

const BUTTONISH_ROLES = new Set(["button", "link", "menuitem", "tab", "checkbox", "radio", "switch", "option", "treeitem"]);
const NATIVE_CONTROLS = new Set(["button", "input", "select", "textarea", "summary"]);

/**
 * Elements that look pressable but are mouse-only: pointer cursor (outermost), no button/link role,
 * and not reachable by Tab. Native controls are left out (unreachable only when disabled).
 * An <a> without href has no link role, so it can be a candidate.
 */
export function fakeButtonsByCursor(
  candidates: { selector: string; tag: string; kinds: string[]; role: string | null }[],
): string[] {
  return candidates
    .filter((c) => c.kinds.includes("clickable") && !c.kinds.includes("tabbable"))
    .filter((c) => !(c.role !== null && BUTTONISH_ROLES.has(c.role)))
    .filter((c) => !NATIVE_CONTROLS.has(c.tag))
    .map((c) => c.selector);
}
