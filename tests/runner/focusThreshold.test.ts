import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import { readFileSync } from "node:fs";
import { launchBrowser, newPage } from "../../runner/browser.ts";
import { runSweep } from "../../runner/sweep.ts";

// Focus styles collected outside the lab site (v0.1 step 11); hidden issue 10 is never used.
const HTML = readFileSync(new URL("../fixtures/focus-styles.html", import.meta.url), "utf8");

let browser: Browser;
let page: Page;
beforeAll(async () => {
  browser = await launchBrowser();
  page = await newPage(browser);
}, 30_000);
afterAll(async () => browser?.close());

describe("focus-visible signal on the focus-styles fixture", () => {
  it("classifies every element as its data-expect says", async () => {
    await page.setContent(HTML);
    const expected = await page.evaluate(() =>
      Object.fromEntries([...document.querySelectorAll("[data-expect]")].map((e) => [`#${e.id}`, e.getAttribute("data-expect")])),
    );
    const r = await runSweep(page);
    const got = Object.fromEntries(r.signals.focusVisible.map((f) => [f.selector, f.result]));
    expect(got).toEqual(expected);
  }, 120_000);

  it("uses screenshots only where no style changed", async () => {
    await page.setContent(HTML);
    const r = await runSweep(page);
    const shots = Object.keys(r.pixelDiffRatios).sort();
    expect(shots).toEqual(["#after", "#before", "#faint", "#none-button", "#none-input", "#none-link", "#parent"]);
  }, 120_000);
});
