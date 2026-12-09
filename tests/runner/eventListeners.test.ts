import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import { launchBrowser, newPage } from "../../runner/browser.ts";
import { elementsWithListeners } from "../../runner/eventListeners.ts";

const HTML = `<!doctype html><html lang="ko"><body>
  <div id="own" style="cursor:pointer">직접 붙은 클릭</div>
  <div id="delegated" style="cursor:pointer">위임된 클릭</div>
  <span id="keys" tabindex="0">키 처리</span>
  <p id="plain">그냥 글</p>
  <script>
    document.getElementById('own').addEventListener('click', () => {});
    document.getElementById('keys').addEventListener('keydown', () => {});
    document.addEventListener('click', (e) => { if (e.target.id === 'delegated') {} });
  </script>
</body></html>`;

let browser: Browser;
let page: Page;
beforeAll(async () => {
  browser = await launchBrowser();
  page = await newPage(browser);
  await page.setContent(HTML);
}, 30_000);
afterAll(async () => browser?.close());

describe("elementsWithListeners (가짜 버튼 후보, 보조: 개발 도구 이벤트 조회)", () => {
  it("finds elements with their own click/key listeners", async () => {
    const r = await elementsWithListeners(page, ["#own", "#delegated", "#keys", "#plain"]);
    expect(r.elements).toEqual([
      { selector: "#own", types: ["click"] },
      { selector: "#keys", types: ["keydown"] },
    ]);
  });

  it("cannot see delegated listeners on an element, only on the document", async () => {
    const r = await elementsWithListeners(page, ["#delegated"]);
    expect(r.elements).toEqual([]);
    expect(r.document).toContain("click");
  });

  it("skips selectors that match nothing", async () => {
    expect((await elementsWithListeners(page, ["#missing"])).elements).toEqual([]);
  });
});
