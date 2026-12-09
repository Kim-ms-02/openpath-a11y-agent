import { describe, expect, it } from "vitest";
import {
  createRegistry,
  idOf,
  locate,
  lookup,
  pageKey,
  registerScan,
  type Candidate,
} from "../../runner/elementRegistry.ts";

const c = (selector: string, text = "", dataK: string | null = null): Candidate => ({
  selector,
  kinds: ["text"],
  tag: "p",
  role: null,
  text,
  dataK,
  rect: { x: 0, y: 0, width: 10, height: 10 },
});

const A = "http://127.0.0.1:3000/lab";
const B = "http://127.0.0.1:3000/lab/search";

describe("pageKey", () => {
  it("keeps path and query, drops the hash", () => {
    expect(pageKey("http://127.0.0.1:3000/lab/search/results?q=a#top")).toBe(
      "http://127.0.0.1:3000/lab/search/results?q=a",
    );
  });
});

describe("registerScan", () => {
  it("numbers a new page p1 and its elements e1, e2, ... in document order", () => {
    const reg = createRegistry();
    const r = registerScan(reg, A, [c("#a"), c("#b")]);
    expect(r.pageId).toBe("p1");
    expect(r.elements.map((e) => e.id)).toEqual(["p1-e1", "p1-e2"]);
    expect(r.added.map((e) => e.id)).toEqual(["p1-e1", "p1-e2"]);
  });

  it("gives the next page the next page number", () => {
    const reg = createRegistry();
    registerScan(reg, A, [c("#a")]);
    expect(registerScan(reg, B, [c("#x")]).elements[0].id).toBe("p2-e1");
  });

  it("keeps the same numbers when the same page is scanned again or revisited", () => {
    const reg = createRegistry();
    registerScan(reg, A, [c("#a"), c("#b")]);
    registerScan(reg, B, [c("#x")]);
    const again = registerScan(reg, A + "#frag", [c("#a"), c("#b")]);
    expect(again.pageId).toBe("p1");
    expect(again.elements.map((e) => e.id)).toEqual(["p1-e1", "p1-e2"]);
    expect(again.added).toEqual([]);
  });

  it("continues numbering for elements that appear later, never reusing numbers", () => {
    const reg = createRegistry();
    registerScan(reg, A, [c("#a"), c("#popup")]);
    registerScan(reg, A, [c("#a")]); // popup closed
    const r = registerScan(reg, A, [c("#a"), c("#results"), c("#popup")]);
    expect(r.added.map((e) => [e.selector, e.id])).toEqual([["#results", "p1-e3"]]);
    expect(r.elements.map((e) => e.id)).toEqual(["p1-e1", "p1-e3", "p1-e2"]);
  });

  it("updates the latest text and position of a known element", () => {
    const reg = createRegistry();
    registerScan(reg, A, [c("#cart", "장바구니 0")]);
    registerScan(reg, A, [c("#cart", "장바구니 1")]);
    expect(lookup(reg, "p1-e1")?.text).toBe("장바구니 1");
  });
});

describe("idOf / lookup", () => {
  it("finds the number for a selector on a page, and the element for a number", () => {
    const reg = createRegistry();
    registerScan(reg, A, [c("#a"), c("#b")]);
    expect(idOf(reg, A, "#b")).toBe("p1-e2");
    expect(idOf(reg, A, "#zzz")).toBeNull();
    expect(idOf(reg, B, "#a")).toBeNull();
    expect(lookup(reg, "p1-e2")?.selector).toBe("#b");
    expect(lookup(reg, "p1-e9")).toBeNull();
    expect(lookup(reg, "p7-e1")).toBeNull();
    expect(lookup(reg, "e1")).toBeNull();
  });
});

describe("locate (unique location saved with report_issue / propose_fix)", () => {
  it("returns url + selector + visible text + record-only key", () => {
    const reg = createRegistry();
    registerScan(reg, B, [c("#q", "검색어 입력칸 아주 긴 글자가 이어지는 경우를 생각해서 자릅니다", "k5vsr")]);
    const loc = locate(reg, "p1-e1");
    expect(loc).toEqual({
      ok: true,
      location: {
        kind: "element",
        id: "p1-e1",
        url: B,
        selector: "#q",
        text: "검색어 입력칸 아주 긴 글자가 이어지는 경우를 생각해서", // first 30 characters
        recordOnly: { dataK: "k5vsr" },
      },
    });
  });

  it("accepts the whole page as a target", () => {
    const reg = createRegistry();
    registerScan(reg, A, [c("#a")]);
    expect(locate(reg, "page", A)).toEqual({ ok: true, location: { kind: "page", url: A } });
  });

  it("refuses numbers that do not exist", () => {
    const reg = createRegistry();
    registerScan(reg, A, [c("#a")]);
    expect(locate(reg, "p1-e5")).toEqual({ ok: false, error: "없는 요소" });
    expect(locate(reg, "hello")).toEqual({ ok: false, error: "없는 요소" });
  });
});
