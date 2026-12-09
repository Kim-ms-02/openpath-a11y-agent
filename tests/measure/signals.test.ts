import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { MEASURE } from "../../src/lib/measure/config.ts";
import {
  contrastFromAxe,
  fakeButtonsByCursor,
  focusVisibleSignal,
  orderJumps,
  trapSuspected,
  unreachable,
  type StyleSnapshot,
  type Sweep,
} from "../../src/lib/measure/signals.ts";

const load = (name: string): Sweep =>
  JSON.parse(readFileSync(new URL(`../fixtures/focus/${name}.json`, import.meta.url), "utf8"));

describe("config", () => {
  it("every threshold carries its reason", () => {
    for (const [name, entry] of Object.entries(MEASURE)) {
      expect(typeof entry.value, name).toBe("number");
      expect(entry.reason.length, name).toBeGreaterThan(10);
    }
  });

  it("uses the initial values from agent.md", () => {
    expect(MEASURE.sweepMaxPresses.value).toBe(40);
    expect(MEASURE.popupSweepPresses.value).toBe(20);
    expect(MEASURE.orderJumpSignalMin.value).toBe(2);
  });
});

describe("trapSuspected (갇힘 의심)", () => {
  it("is on when focus never leaves the open popup in 20 presses — also for a normal popup", () => {
    expect(trapSuspected(load("popup-normal"))).toBe(true);
    expect(trapSuspected(load("popup-trapped"))).toBe(true);
  });

  it("is off when focus leaves the popup, or no popup is open", () => {
    expect(trapSuspected(load("popup-escapes"))).toBe(false);
    expect(trapSuspected(load("signup-clean"))).toBe(false);
  });

  it("is off when fewer than 20 presses were made", () => {
    const s = load("popup-trapped");
    expect(trapSuspected({ ...s, presses: 19, steps: s.steps.slice(0, 19) })).toBe(false);
  });
});

describe("orderJumps (이동 순서 튐)", () => {
  it("counts each upward jump to a higher row (issue 8 gives 2 → signal)", () => {
    const r = orderJumps(load("signup-issue8"));
    expect(r.count).toBe(2);
    expect(r.signal).toBe(true);
    expect(r.jumps.map((j) => [j.from, j.to])).toEqual([
      ["#name", "#email"],
      ["#email", "#password"],
    ]);
  });

  it("is 0 when the visual order matches", () => {
    expect(orderJumps(load("signup-clean"))).toMatchObject({ count: 0, signal: false });
  });

  it("does not count moving from the header down into the page", () => {
    expect(orderJumps(load("signup-clean")).count).toBe(0);
  });

  it("does not count a line wrap to the first cell of the next row", () => {
    expect(orderJumps(load("home-grid-wrap")).count).toBe(0);
  });

  it("counts a leftward move on the same row, below the signal threshold when only once", () => {
    const r = orderJumps(load("same-row-left"));
    expect(r.count).toBe(1);
    expect(r.signal).toBe(false);
    expect(r.jumps[0].kind).toBe("left_same_row");
  });

  it("does not count entering or leaving a popup", () => {
    expect(orderJumps(load("popup-enter-exit")).count).toBe(0);
  });

  it("does not count the wrap from the last element back to the first", () => {
    expect(orderJumps(load("wrap-to-first")).count).toBe(0);
  });

  it("does not count laps inside a popup that started on its first element", () => {
    const take = { selector: "#take", rect: { x: 500, y: 434, width: 100, height: 44 }, inDialog: true };
    const close = { selector: "#close", rect: { x: 610, y: 434, width: 80, height: 44 }, inDialog: true };
    const steps = Array.from({ length: 20 }, (_, i) => (i % 2 === 0 ? close : take));
    const sweep = { url: "http://x/", dialogOpen: true, presses: 20, wrapped: false, startSelector: "#take", steps };
    expect(orderJumps(sweep).count).toBe(0);
  });
});

describe("unreachable (도달 못 함)", () => {
  const sweep = load("signup-clean");
  const cand = (selector: string, kinds: string[]) => ({ selector, kinds });

  it("lists clickable-looking elements focus never reached", () => {
    const r = unreachable(
      [cand("#logo", ["tabbable", "clickable"]), cand("#fake", ["clickable", "text"]), cand("#para", ["text"])],
      sweep,
    );
    expect(r).toEqual(["#fake"]);
  });

  it("is empty when every clickable-looking element was reached", () => {
    expect(unreachable([cand("#logo", ["clickable"]), cand("#cart", ["clickable"])], sweep)).toEqual([]);
  });

  it("can limit the check to the open popup", () => {
    const r = unreachable(
      [cand("main > div > #fake", ["clickable"]), cand("#dlg > #take", ["clickable"]), cand("#dlg > #x", ["clickable"])],
      { ...load("popup-normal"), steps: [{ selector: "#dlg > #take", rect: { x: 0, y: 0, width: 1, height: 1 }, inDialog: true }] },
      { withinSelector: "#dlg" },
    );
    expect(r).toEqual(["#dlg > #x"]);
  });
});

describe("focusVisibleSignal (포커스 표시 없음)", () => {
  const base: StyleSnapshot = {
    outlineStyle: "none",
    outlineWidth: "0px",
    outlineColor: "rgb(0, 0, 0)",
    outlineOffset: "0px",
    boxShadow: "none",
    backgroundColor: "rgba(0, 0, 0, 0)",
    borderColor: "rgb(0, 0, 0)",
    borderWidth: "0px",
    color: "rgb(11, 79, 168)",
    textDecorationLine: "underline",
  };

  it("is visible when an outline appears on focus", () => {
    const r = focusVisibleSignal({ before: base, after: { ...base, outlineStyle: "solid", outlineWidth: "3px" } });
    expect(r.result).toBe("visible");
    expect(r.changed).toContain("outline");
  });

  it("is visible for other style changes (shadow, background, border, color, underline)", () => {
    expect(focusVisibleSignal({ before: base, after: { ...base, boxShadow: "0 0 0 3px red" } }).result).toBe("visible");
    expect(focusVisibleSignal({ before: base, after: { ...base, backgroundColor: "rgb(255, 255, 0)" } }).result).toBe("visible");
    expect(
      focusVisibleSignal({ before: base, after: { ...base, borderColor: "rgb(255, 0, 0)", borderWidth: "2px" } }).result,
    ).toBe("visible");
    expect(focusVisibleSignal({ before: base, after: { ...base, color: "rgb(0, 0, 0)" } }).result).toBe("visible");
    expect(focusVisibleSignal({ before: base, after: { ...base, textDecorationLine: "none" } }).result).toBe("visible");
  });

  it("treats zero-width outlines/borders, or color changes on them, as no change", () => {
    expect(focusVisibleSignal({ before: base, after: { ...base, borderColor: "rgb(255, 0, 0)" } }).result).toBe(
      "needs_screenshot",
    );
    expect(focusVisibleSignal({ before: base, after: { ...base, outlineStyle: "solid", outlineWidth: "0px" } }).result).toBe(
      "needs_screenshot",
    );
    expect(focusVisibleSignal({ before: base, after: { ...base, outlineColor: "rgb(255, 0, 0)" } }).result).toBe(
      "needs_screenshot",
    );
  });

  it("asks for a screenshot comparison when no style changed, then uses the threshold", () => {
    expect(focusVisibleSignal({ before: base, after: base }).result).toBe("needs_screenshot");
    const min = MEASURE.focusPixelDiffMin.value;
    expect(focusVisibleSignal({ before: base, after: base, pixelDiffRatio: min }).result).toBe("visible");
    expect(focusVisibleSignal({ before: base, after: base, pixelDiffRatio: min / 2 }).result).toBe("not_visible");
  });
});

describe("contrastFromAxe (색 대비)", () => {
  it("passes axe-core color-contrast results through unchanged", () => {
    const axe = {
      violations: [
        { id: "color-contrast", nodes: [{ target: ["#p1"] }, { target: ["#p2"] }] },
        { id: "image-alt", nodes: [{ target: ["#img"] }] },
      ],
    };
    expect(contrastFromAxe(axe)).toEqual(["#p1", "#p2"]);
    expect(contrastFromAxe({ violations: [] })).toEqual([]);
  });
});

describe("fakeButtonsByCursor (가짜 버튼 후보, 주 기준)", () => {
  const c = (selector: string, tag: string, kinds: string[], role: string | null = null) => ({ selector, tag, kinds, role });

  it("pointer cursor + no button/link role + not reachable by Tab", () => {
    const r = fakeButtonsByCursor([
      c("#fake", "div", ["clickable", "text"]),
      c("#link", "a", ["clickable", "tabbable"]),
      c("#btn", "button", ["clickable", "tabbable"]),
      c("#para", "p", ["text"]),
    ]);
    expect(r).toEqual(["#fake"]);
  });

  it("does not count elements that already have a button or link role", () => {
    expect(fakeButtonsByCursor([c("#r", "div", ["clickable"], "button"), c("#l", "span", ["clickable"], "link")])).toEqual([]);
  });

  it("does not count native controls that are only unreachable because they are disabled", () => {
    expect(fakeButtonsByCursor([c("#d", "button", ["clickable"]), c("#i", "input", ["clickable", "input"])])).toEqual([]);
  });

  it("counts an anchor without href (it has no link role)", () => {
    expect(fakeButtonsByCursor([c("#a", "a", ["clickable", "text"])])).toEqual(["#a"]);
  });
});
