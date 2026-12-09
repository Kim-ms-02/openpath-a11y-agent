import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import { focusStyle, launchBrowser, newPage, pressKey, readFocus, screenshotFocus, typeText } from "../../runner/browser.ts";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const HTML = `<!doctype html><html lang="ko"><head><style>
  body { margin: 0; height: 2000px; }
  button:focus { outline: 3px solid rgb(255, 0, 0); }
  #plain:focus { outline: none; }
  #far { position: absolute; top: 1500px; left: 40px; }
</style></head><body>
  <a href="#x" data-k="k0001">첫 링크</a>
  <button data-k="k0002" aria-label="장바구니 열기">🛒</button>
  <input id="plain" aria-label="검색어" data-k="k0003">
  <div role="dialog" aria-label="쿠폰"><button id="far">닫기</button></div>
</body></html>`;

let browser: Browser;
let page: Page;
const dir = mkdtempSync(join(tmpdir(), "openpath-test-"));

beforeAll(async () => {
  browser = await launchBrowser();
  page = await newPage(browser);
  await page.setContent(HTML);
}, 30_000);

afterAll(async () => {
  await browser?.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("runner browser basics", () => {
  it("reports no focused element at the start of the page", async () => {
    const f = await readFocus(page);
    expect(f.inPage).toBe(false);
  });

  it("moves focus with Tab and reads role, accessible name and record-only key", async () => {
    await pressKey(page, "Tab");
    const f = await readFocus(page);
    expect(f.inPage).toBe(true);
    expect(f.role).toBe("link");
    expect(f.name).toBe("첫 링크");
    expect(f.recordOnly.dataK).toBe("k0001");

    await pressKey(page, "Tab");
    const b = await readFocus(page);
    expect(b.role).toBe("button");
    expect(b.name).toBe("장바구니 열기");
  });

  it("reads the focused element's style (outline)", async () => {
    const s = await focusStyle(page);
    expect(s?.outlineStyle).toBe("solid");
    expect(s?.outlineColor).toBe("rgb(255, 0, 0)");
  });

  it("goes back with Shift+Tab", async () => {
    await pressKey(page, "Shift+Tab");
    expect((await readFocus(page)).name).toBe("첫 링크");
  });

  it("gives page coordinates that do not depend on scrolling and knows the enclosing dialog", async () => {
    for (let i = 0; i < 3; i++) await pressKey(page, "Tab");
    const f = await readFocus(page);
    expect(f.name).toBe("닫기");
    expect(f.inDialog).toBe(true);
    expect(f.rect?.y).toBeGreaterThanOrEqual(1500);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  });

  it("refuses keys that are not allowed", async () => {
    await expect(pressKey(page, "Control+L")).rejects.toThrow(/허용되지 않은 키/);
  });

  it("takes a screenshot around the focused element", async () => {
    const file = join(dir, "focus.png");
    const ok = await screenshotFocus(page, file);
    expect(ok).toBe(true);
    expect(existsSync(file)).toBe(true);
  });
  it("types text into the focused input only", async () => {
    await page.setContent('<!doctype html><html lang="ko"><body><input aria-label="검색어" id="q"><p>글</p></body></html>');
    await pressKey(page, "Tab");
    await typeText(page, "운동화");
    expect(await page.inputValue("#q")).toBe("운동화");
  });

  it("refuses to type when the focus is not on a text field", async () => {
    await page.setContent('<!doctype html><html lang="ko"><body><a href="#a">링크</a></body></html>');
    await pressKey(page, "Tab");
    await expect(typeText(page, "x")).rejects.toThrow(/입력칸/);
    await page.setContent("<!doctype html><html><body></body></html>");
    await expect(typeText(page, "x")).rejects.toThrow(/입력칸/);
  });
});
