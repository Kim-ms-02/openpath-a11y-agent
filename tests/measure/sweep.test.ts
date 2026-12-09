import { describe, expect, it } from "vitest";
import { MEASURE } from "../../src/lib/measure/config.ts";
import { computeSignals, recordPress, startSweep, type Observation } from "../../src/lib/measure/sweep.ts";
import type { StyleSnapshot } from "../../src/lib/measure/signals.ts";

const rect = (y: number, x = 0) => ({ x, y, width: 50, height: 20 });
const at = (selector: string, y: number, inDialog = false): Observation => ({ inPage: true, selector, rect: rect(y), inDialog });
const outside: Observation = { inPage: false, selector: null, rect: null, inDialog: false };

describe("recordPress (page sweep)", () => {
  it("records each Tab position and stops when focus comes back to the first element", () => {
    let s = startSweep("http://x/", false);
    for (const o of [at("#a", 0), at("#b", 30), outside, at("#a", 0)]) s = recordPress(s, o);
    expect(s.done).toBe(true);
    expect(s.sweep.wrapped).toBe(true);
    expect(s.sweep.presses).toBe(4);
    expect(s.sweep.steps.map((x) => x.selector)).toEqual(["#a", "#b"]);
  });

  it("does not record the step where focus is outside the page (address bar)", () => {
    let s = startSweep("http://x/", false);
    s = recordPress(s, at("#a", 0));
    s = recordPress(s, outside);
    expect(s.sweep.steps).toHaveLength(1);
    expect(s.done).toBe(false);
  });

  it("stops at the press limit (40) without wrapping", () => {
    let s = startSweep("http://x/", false);
    for (let i = 0; i < 100 && !s.done; i++) s = recordPress(s, at(`#e${i}`, i * 30));
    expect(s.sweep.presses).toBe(MEASURE.sweepMaxPresses.value);
    expect(s.sweep.wrapped).toBe(false);
    expect(s.done).toBe(true);
  });

  it("refuses presses after it is done", () => {
    let s = startSweep("http://x/", false);
    s = recordPress(s, at("#a", 0));
    s = recordPress(s, at("#a", 0));
    expect(() => recordPress(s, at("#b", 0))).toThrow();
  });
});

describe("recordPress (popup sweep)", () => {
  it("keeps pressing 20 times even after coming back to the first element, recording every step", () => {
    let s = startSweep("http://x/", true);
    for (let i = 0; i < 25 && !s.done; i++) s = recordPress(s, at(i % 2 ? "#close" : "#take", 300, true));
    expect(s.done).toBe(true);
    expect(s.sweep.presses).toBe(MEASURE.popupSweepPresses.value);
    expect(s.sweep.steps).toHaveLength(20);
    expect(s.sweep.dialogOpen).toBe(true);
  });

  it("remembers where the sweep started", () => {
    expect(startSweep("http://x/", true, "#take").sweep.startSelector).toBe("#take");
    expect(startSweep("http://x/", false).sweep.startSelector).toBeNull();
  });
});

describe("computeSignals", () => {
  const plain: StyleSnapshot = {
    outlineStyle: "none", outlineWidth: "0px", outlineColor: "rgb(0, 0, 0)", outlineOffset: "0px",
    boxShadow: "none", backgroundColor: "rgba(0, 0, 0, 0)", borderColor: "rgb(0, 0, 0)", borderWidth: "0px",
    color: "rgb(0, 0, 0)", textDecorationLine: "none",
  };
  const ring = { ...plain, outlineStyle: "solid", outlineWidth: "3px" };

  it("combines the four signals for one page", () => {
    let s = startSweep("http://x/", false);
    for (const o of [at("#a", 100), at("#b", 50), at("#c", 0), at("#a", 100)]) s = recordPress(s, o);
    const r = computeSignals({
      sweep: s.sweep,
      candidates: [
        { selector: "#a", kinds: ["tabbable", "clickable"] },
        { selector: "#fake", kinds: ["clickable"] },
      ],
      unfocusedStyles: { "#a": plain, "#b": plain, "#c": plain },
      focusedStyles: { "#a": ring, "#b": plain, "#c": ring },
    });
    expect(r.trapSuspected).toBe(false);
    expect(r.unreachable).toEqual(["#fake"]);
    expect(r.orderJumps.count).toBe(2);
    expect(r.orderJumps.signal).toBe(true);
    expect(r.focusVisible).toEqual([
      { selector: "#a", result: "visible", changed: ["outline"] },
      { selector: "#b", result: "needs_screenshot", changed: [] },
      { selector: "#c", result: "visible", changed: ["outline"] },
    ]);
  });

  it("uses the screenshot ratio when no style changed", () => {
    let s = startSweep("http://x/", false);
    for (const o of [at("#a", 0), at("#b", 30), at("#a", 0)]) s = recordPress(s, o);
    const r = computeSignals({
      sweep: s.sweep,
      candidates: [],
      unfocusedStyles: { "#a": plain, "#b": plain },
      focusedStyles: { "#a": plain, "#b": plain },
      pixelDiffRatios: { "#a": 0, "#b": 0.5 },
    });
    expect(r.focusVisible.map((f) => f.result)).toEqual(["not_visible", "visible"]);
  });

  it("checks reachability only inside the popup when the sweep ran in a popup", () => {
    let s = startSweep("http://x/", true);
    for (let i = 0; i < 20; i++) s = recordPress(s, at("#dlg > #take", 300, true));
    const r = computeSignals({
      sweep: s.sweep,
      dialogSelector: "#dlg",
      candidates: [
        { selector: "#dlg > #take", kinds: ["clickable"] },
        { selector: "main > #buy", kinds: ["clickable"] },
      ],
      unfocusedStyles: {},
      focusedStyles: {},
    });
    expect(r.trapSuspected).toBe(true);
    expect(r.unreachable).toEqual([]);
  });
});
