import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import { launchBrowser, newPage } from "../../runner/browser.ts";
import { AXE_TAGS, runAxe } from "../../runner/axe.ts";

let browser: Browser;
let page: Page;
beforeAll(async () => {
  browser = await launchBrowser();
  page = await newPage(browser);
}, 30_000);
afterAll(async () => browser?.close());

const CLEAN = `<!doctype html><html lang="ko"><head><title>깨끗</title></head><body>
  <main><h1>제목</h1><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="빨간 점" width="1" height="1"></main>
</body></html>`;

describe("runAxe", () => {
  it("runs the pinned axe-core version with WCAG A/AA and best-practice rules", async () => {
    await page.setContent(CLEAN);
    const r = await runAxe(page);
    expect(r.version).toBe("4.14.1");
    expect(AXE_TAGS).toEqual(expect.arrayContaining(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"]));
    expect(r.violations).toEqual([]);
  }, 30_000);

  it("reports violations with targets and the record-only key of each element", async () => {
    await page.setContent(`<!doctype html><html><head><title>문제</title></head><body><main><h1>제목</h1>
      <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" data-k="k1234" width="1" height="1"></main></body></html>`);
    const r = await runAxe(page);
    const ids = r.violations.map((v) => v.id);
    expect(ids).toContain("image-alt");
    expect(ids).toContain("html-has-lang");
    const img = r.violations.find((v) => v.id === "image-alt")!;
    expect(img.nodes[0].target).toBe("img");
    expect(img.nodes[0].recordOnly.dataK).toBe("k1234");
    expect(img.impact).toBeTruthy();
  }, 30_000);
});
