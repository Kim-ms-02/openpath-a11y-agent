import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import { launchBrowser, newPage, readFocus } from "../../runner/browser.ts";
import { runSweep } from "../../runner/sweep.ts";

const PAGE = `<!doctype html><html lang="ko"><head><style>
  :focus { outline: 3px solid red; } #quiet:focus { outline: none; }
  .fake { cursor: pointer; }
</style></head><body>
  <a href="#1" id="one">하나</a> <a href="#2" id="two">둘</a>
  <button id="quiet">조용한 버튼</button>
  <div class="fake" id="fake">가짜 버튼</div>
</body></html>`;

const POPUP = `<!doctype html><html lang="ko"><body>
  <a href="#x" id="behind">뒤 링크</a>
  <div role="dialog" aria-modal="true" aria-label="쿠폰" id="dlg">
    <button id="take">받기</button><button id="close">닫기</button>
  </div>
  <script>
    const items = [...document.querySelectorAll('#dlg button')];
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      e.preventDefault();
      const i = items.indexOf(document.activeElement);
      items[(i + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
    });
    items[0].focus();
  </script>
</body></html>`;

let browser: Browser;
let page: Page;
beforeAll(async () => {
  browser = await launchBrowser();
  page = await newPage(browser);
}, 30_000);
afterAll(async () => browser?.close());

describe("runSweep (page)", () => {
  it("walks the page once, records order, styles and signals, then returns focus to the page start", async () => {
    await page.setContent(PAGE);
    const r = await runSweep(page);
    expect(r.sweep.dialogOpen).toBe(false);
    expect(r.sweep.wrapped).toBe(true);
    expect(r.sweep.steps.map((s) => s.selector)).toEqual(["#one", "#two", "#quiet"]);
    expect(r.signals.unreachable).toEqual(["#fake"]);
    expect(r.signals.trapSuspected).toBe(false);
    expect(r.signals.focusVisible.find((f) => f.selector === "#one")?.result).toBe("visible");
    // No style change on focus: the sweep compares screenshots and finds nothing changed.
    expect(r.signals.focusVisible.find((f) => f.selector === "#quiet")?.result).toBe("not_visible");
    expect(r.pixelDiffRatios["#quiet"]).toBe(0);
    expect((await readFocus(page)).inPage).toBe(false);
  }, 60_000);

  it("starts from the page start even if something was focused before", async () => {
    await page.setContent(PAGE);
    await page.focus("#quiet");
    const r = await runSweep(page);
    expect(r.sweep.steps[0].selector).toBe("#one");
  }, 60_000);
});

describe("runSweep (popup open)", () => {
  it("sweeps inside the popup 20 times, flags trap suspicion, and puts focus back on the popup's first element", async () => {
    await page.setContent(POPUP);
    const r = await runSweep(page);
    expect(r.sweep.dialogOpen).toBe(true);
    expect(r.dialogSelector).toBe("#dlg");
    expect(r.sweep.presses).toBe(20);
    expect(r.signals.trapSuspected).toBe(true);
    expect(r.signals.unreachable).toEqual([]);
    expect((await readFocus(page)).name).toBe("받기");
  }, 60_000);
});
