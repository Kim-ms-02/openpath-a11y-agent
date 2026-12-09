import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import { launchBrowser, newPage } from "../../runner/browser.ts";
import { changedPixelRatio } from "../../runner/pixelDiff.ts";

let browser: Browser;
let page: Page;
beforeAll(async () => {
  browser = await launchBrowser();
  page = await newPage(browser);
}, 30_000);
afterAll(async () => browser?.close());

async function shot(html: string): Promise<Buffer> {
  await page.setContent(`<!doctype html><body style="margin:0">${html}</body>`);
  return page.screenshot({ clip: { x: 0, y: 0, width: 100, height: 100 } });
}

describe("changedPixelRatio", () => {
  it("is 0 for identical images", async () => {
    const a = await shot('<div style="width:100px;height:100px;background:#fff"></div>');
    expect(await changedPixelRatio(page, a, a)).toBe(0);
  });

  it("is the share of pixels that changed", async () => {
    const a = await shot('<div style="width:100px;height:100px;background:#fff"></div>');
    const b = await shot('<div style="width:100px;height:100px;background:#fff"><div style="width:100px;height:10px;background:#000"></div></div>');
    expect(await changedPixelRatio(page, a, b)).toBeCloseTo(0.1, 2);
  });

  it("ignores tiny color noise below the per-channel tolerance", async () => {
    const a = await shot('<div style="width:100px;height:100px;background:#ffffff"></div>');
    const b = await shot('<div style="width:100px;height:100px;background:#fafafa"></div>');
    expect(await changedPixelRatio(page, a, b)).toBe(0);
  });

  it("refuses images of different sizes", async () => {
    const a = await shot("");
    await page.setContent("<body></body>");
    const b = await page.screenshot({ clip: { x: 0, y: 0, width: 50, height: 50 } });
    await expect(changedPixelRatio(page, a, b)).rejects.toThrow();
  });

  it("leaves the page it was given untouched", async () => {
    await page.setContent('<p id="keep">그대로</p>');
    const a = await page.screenshot();
    await changedPixelRatio(page, a, a);
    expect(await page.textContent("#keep")).toBe("그대로");
  });
});
