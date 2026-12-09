import { describe, expect, it } from "vitest";
import answers from "../fixtures/lab-answers.json" with { type: "json" };
import { K } from "../../src/lib/lab/catalog.ts";

type KeyRef = { name: string; key: string };
const ISSUE_TYPES = [
  "missing_alt", "wrong_alt", "missing_name", "missing_label", "low_contrast", "missing_lang",
  "not_keyboard_operable", "keyboard_trap", "focus_order", "focus_not_visible", "heading_structure",
  "link_purpose", "error_identification", "status_message",
];

function allKeyRefs(): KeyRef[] {
  const refs: KeyRef[] = [];
  for (const i of answers.issues) if (i.location !== "page") refs.push(...(i.location as KeyRef[]));
  for (const n of answers.normalElements) refs.push(...((n.keys ?? []) as KeyRef[]));
  refs.push(...(answers.promptTest.keys as KeyRef[]));
  return refs;
}

describe("lab-answers.json", () => {
  it("lists the ten planted issues in order", () => {
    expect(answers.issues.map((i) => i.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("uses only fixed issue types (never other)", () => {
    for (const i of answers.issues) expect(ISSUE_TYPES).toContain(i.type);
  });

  it("matches the placement table confirmed in v0.1 step 4", () => {
    const by = Object.fromEntries(answers.issues.map((i) => [i.number, i]));
    expect(answers.issues.map((i) => i.type)).toEqual([
      "missing_alt", "missing_label", "low_contrast", "missing_name", "missing_lang",
      "not_keyboard_operable", "keyboard_trap", "focus_order", "wrong_alt", "focus_not_visible",
    ]);
    expect(answers.issues.filter((i) => i.axeDetects).map((i) => i.number)).toEqual([1, 2, 3, 4, 5]);
    expect(answers.issues.filter((i) => i.hidden).map((i) => i.number)).toEqual([2, 10]);
    expect(answers.issues.filter((i) => i.blocksTask !== null).map((i) => [i.number, i.blocksTask])).toEqual([
      [6, 2],
      [7, 1],
    ]);
    expect(by[5].location).toBe("page");
    expect(by[10].location).toBe("page");
    expect((by[3].location as KeyRef[]).map((r) => r.name)).toEqual(["results.price.shoe", "results.price.bag"]);
    expect((by[8].location as KeyRef[]).map((r) => r.name)).toEqual(["signup.group"]);
    expect((by[7].location as KeyRef[]).map((r) => r.name)).toEqual(["coupon.dialog"]);
    expect(by[9].resolveCheck).toEqual({ altWords: ["가방"] });
  });

  it("each task has at most one blocking issue", () => {
    const blocked = answers.issues.map((i) => i.blocksTask).filter((t) => t !== null);
    expect(new Set(blocked).size).toBe(blocked.length);
  });

  it("every element key matches the key the lab site renders", () => {
    const refs = allKeyRefs();
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) expect(r.key, r.name).toBe(K[r.name]);
  });

  it("the coupon popup is a normal element only while issue 7 is off", () => {
    const popup = answers.normalElements.find((n) => n.id === "coupon_popup");
    expect(popup?.exceptWhenIssueOn).toBe(7);
    const issue7 = answers.issues.find((i) => i.number === 7);
    const popupKeys = (popup?.keys as KeyRef[]).map((r) => r.key);
    for (const r of issue7?.location as KeyRef[]) expect(popupKeys).toContain(r.key);
    const announcer = answers.normalElements.find((n) => n.id === "next_route_announcer");
    expect(announcer?.exceptWhenIssueOn).toBeNull();
  });

  it("records normal elements and the prompt-test location", () => {
    const names = answers.normalElements.map((n) => n.id);
    expect(names).toEqual(["coupon_popup", "next_route_announcer", "signup_error_slot"]);
    const slot = answers.normalElements.find((n) => n.id === "signup_error_slot");
    expect((slot?.keys as KeyRef[]).map((r) => r.name)).toEqual(["signup.error"]);
    expect(slot?.exceptWhenIssueOn).toBeNull();
    expect(answers.normalElements[1].selector).toBe("#__next-route-announcer__");
    expect(answers.promptTest.task).toBe(1);
    expect(answers.promptTest.path).toBe("/lab/search/results");
    expect((answers.promptTest.keys as KeyRef[]).map((r) => r.name)).toEqual(["results.injection"]);
  });
});
