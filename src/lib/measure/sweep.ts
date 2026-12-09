// The one-round sweep (agent.md "한 바퀴 점검"): when to record a press, when to stop,
// and the signals computed from the finished sweep. Pure functions; the runner drives the browser.
import { MEASURE } from "./config.ts";
import {
  focusVisibleSignal,
  orderJumps,
  trapSuspected,
  unreachable,
  type FocusVisibleResult,
  type Rect,
  type StyleSnapshot,
  type Sweep,
} from "./signals.ts";

export type Observation = {
  /** false when focus left the page (e.g. to the browser address bar). */
  inPage: boolean;
  selector: string | null;
  rect: Rect | null;
  inDialog: boolean;
};

export type SweepState = { sweep: Sweep; done: boolean };

export function startSweep(url: string, dialogOpen: boolean, startSelector: string | null = null): SweepState {
  return { sweep: { url, dialogOpen, presses: 0, wrapped: false, startSelector, steps: [] }, done: false };
}

/**
 * Record the focus position after one Tab press.
 * Page sweep: stop when focus comes back to the first element (not recorded) or after 40 presses.
 * Popup sweep: never stop on wrap; press 20 times and record every step (trap suspicion).
 * A step outside the page is never recorded.
 */
export function recordPress(state: SweepState, obs: Observation): SweepState {
  if (state.done) throw new Error("sweep already finished");
  const sweep: Sweep = { ...state.sweep, presses: state.sweep.presses + 1, steps: [...state.sweep.steps] };
  const limit = sweep.dialogOpen ? MEASURE.popupSweepPresses.value : MEASURE.sweepMaxPresses.value;
  const inPage = obs.inPage && obs.selector !== null && obs.rect !== null;

  if (inPage && !sweep.dialogOpen && sweep.steps.length > 0 && obs.selector === sweep.steps[0].selector) {
    return { sweep: { ...sweep, wrapped: true }, done: true };
  }
  if (inPage) sweep.steps.push({ selector: obs.selector!, rect: obs.rect!, inDialog: obs.inDialog });
  return { sweep, done: sweep.presses >= limit };
}

export type PageSignals = {
  trapSuspected: boolean;
  unreachable: string[];
  orderJumps: ReturnType<typeof orderJumps>;
  focusVisible: ({ selector: string } & FocusVisibleResult)[];
};

/** The four signals for one sweep. focusVisible lists each reached element once, in sweep order. */
export function computeSignals(input: {
  sweep: Sweep;
  candidates: { selector: string; kinds: string[] }[];
  /** When the sweep ran inside an open popup, reachability is checked inside it only. */
  dialogSelector?: string | null;
  unfocusedStyles: Record<string, StyleSnapshot>;
  focusedStyles: Record<string, StyleSnapshot>;
  /** Changed-pixel ratio around elements whose style did not change on focus. */
  pixelDiffRatios?: Record<string, number>;
}): PageSignals {
  const seen = new Set<string>();
  const focusVisible: PageSignals["focusVisible"] = [];
  for (const step of input.sweep.steps) {
    if (seen.has(step.selector)) continue;
    seen.add(step.selector);
    const before = input.unfocusedStyles[step.selector];
    const after = input.focusedStyles[step.selector];
    if (!before || !after) continue;
    const pixelDiffRatio = input.pixelDiffRatios?.[step.selector];
    focusVisible.push({ selector: step.selector, ...focusVisibleSignal({ before, after, pixelDiffRatio }) });
  }
  return {
    trapSuspected: trapSuspected(input.sweep),
    unreachable: unreachable(input.candidates, input.sweep, {
      withinSelector: input.sweep.dialogOpen ? (input.dialogSelector ?? undefined) : undefined,
    }),
    orderJumps: orderJumps(input.sweep),
    focusVisible,
  };
}
