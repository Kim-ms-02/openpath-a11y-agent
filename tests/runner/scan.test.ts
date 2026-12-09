import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import { launchBrowser, newPage, pressKey } from "../../runner/browser.ts";
import { focusedSelector, resolveSelector, scanPage } from "../../runner/scan.ts";

const HTML = `<!doctype html><html lang="ko"><head><style>
  .fake { cursor: pointer; padding: 4px; }
  .sr { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0,0,0,0); }
</style></head><body>
  <header><a href="#h" id="home">홈</a></header>
  <main>
    <h1>제목</h1>
    <p>설명 글</p>
    <p class="sr">화면에는 안 보이는 글</p>
    <p aria-hidden="true">낭독기에서 숨긴 글</p>
    <div style="display:none"><button>숨은 버튼</button></div>
    <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="그림" width="10" height="10">
    <ul><li>하나</li><li>둘</li></ul>
    <form><fieldset><legend>묶음</legend><label for="n">이름</label><input id="n"></fieldset></form>
    <div class="fake" data-k="k9999"><span>결제하기</span></div>
    <div role="dialog" aria-label="팝업"><button>닫기</button></div>
  </main>
</body></html>`;

let browser: Browser;
let page: Page;

beforeAll(async () => {
  browser = await launchBrowser();
  page = await newPage(browser);
  await page.setContent(HTML);
}, 30_000);
afterAll(async () => browser?.close());

const find = (cs: Awaited<ReturnType<typeof scanPage>>, text: string) => cs.find((c) => c.text === text);

describe("scanPage", () => {
  it("collects the element kinds agent.md lists, in document order", async () => {
    const cs = await scanPage(page);
    expect(find(cs, "홈")?.kinds).toContain("tabbable");
    expect(find(cs, "제목")?.kinds).toContain("heading");
    expect(find(cs, "설명 글")?.kinds).toContain("text");
    expect(cs.find((c) => c.tag === "img")?.kinds).toContain("image");
    expect(cs.find((c) => c.tag === "input")?.kinds).toEqual(expect.arrayContaining(["input", "tabbable"]));
    for (const tag of ["ul", "form", "fieldset"]) expect(cs.find((c) => c.tag === tag)?.kinds).toContain("group");
    expect(cs.find((c) => c.role === "dialog")?.kinds).toContain("group");
    const order = cs.map((c) => c.text);
    expect(order.indexOf("홈")).toBeLessThan(order.indexOf("제목"));
  });

  it("marks links as clickable-looking too", async () => {
    expect(find(await scanPage(page), "홈")?.kinds).toEqual(expect.arrayContaining(["clickable", "tabbable"]));
  });

  it("finds the mouse-only fake button once (outermost pointer element) and keeps its key for the record", async () => {
    const cs = await scanPage(page);
    const fakes = cs.filter((c) => c.kinds.includes("clickable") && !c.kinds.includes("tabbable"));
    expect(fakes).toHaveLength(1);
    expect(fakes[0].tag).toBe("div");
    expect(fakes[0].kinds).not.toContain("tabbable");
    expect(fakes[0].dataK).toBe("k9999");
  });

  it("includes text a screen reader reads even if visually hidden, excludes aria-hidden and display:none", async () => {
    const texts = (await scanPage(page)).map((c) => c.text);
    expect(texts).toContain("화면에는 안 보이는 글");
    expect(texts).not.toContain("낭독기에서 숨긴 글");
    expect(texts).not.toContain("숨은 버튼");
  });

  it("gives selectors that point back to exactly that element", async () => {
    for (const c of await scanPage(page)) {
      expect(await resolveSelector(page, c.selector), c.selector).toBe(1);
    }
  });

  it("finds new elements after the screen changes, keeping old selectors stable", async () => {
    const before = await scanPage(page);
    await page.evaluate(() => {
      const p = document.createElement("p");
      p.textContent = "새로 나타난 안내";
      document.querySelector("main")!.append(p);
    });
    const after = await scanPage(page);
    expect(after.map((c) => c.text)).toContain("새로 나타난 안내");
    for (const b of before) expect(after.map((a) => a.selector)).toContain(b.selector);
  });

  it("keeps an element's selector when a later sibling (e.g. a popup) is removed", async () => {
    await page.evaluate(() => {
      const main = document.querySelector("main")!;
      const box = document.createElement("section");
      box.innerHTML = "<p>앞 상자 글</p>";
      const pop = document.createElement("section");
      pop.innerHTML = "<p>뒤 팝업 글</p>";
      main.append(box, pop);
    });
    const before = (await scanPage(page)).find((c) => c.text === "앞 상자 글")?.selector;
    await page.evaluate(() => document.querySelector("main")!.lastElementChild!.remove());
    const after = (await scanPage(page)).find((c) => c.text === "앞 상자 글")?.selector;
    expect(before).toBeDefined();
    expect(after).toBe(before);
  });

  it("reports the selector of the focused element", async () => {
    await pressKey(page, "Tab");
    const sel = await focusedSelector(page);
    const home = (await scanPage(page)).find((c) => c.text === "홈");
    expect(sel).toBe(home?.selector);
  });
});
