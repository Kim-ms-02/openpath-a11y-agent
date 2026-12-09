// Secondary fake-button check (agent.md): ask Chromium's DevTools which elements have their own
// click/key listeners. React attaches listeners to the root, not to each element, so on the lab
// site this finds little; the pointer-cursor rule (fakeButtonsByCursor) is the main criterion.
import type { Page } from "playwright";

const PRESS_EVENTS = new Set(["click", "mousedown", "mouseup", "pointerdown", "pointerup", "keydown", "keyup", "keypress", "touchstart", "touchend"]);

export type ListenerResult = {
  elements: { selector: string; types: string[] }[];
  /** Press-type listeners on document (delegation; cannot be tied to one element). */
  document: string[];
};

export async function elementsWithListeners(page: Page, selectors: string[]): Promise<ListenerResult> {
  const cdp = await page.context().newCDPSession(page);
  try {
    const typesOf = async (expression: string): Promise<string[] | null> => {
      const { result } = await cdp.send("Runtime.evaluate", { expression });
      if (!result.objectId) return null;
      const { listeners } = await cdp.send("DOMDebugger.getEventListeners", { objectId: result.objectId, depth: 0 });
      await cdp.send("Runtime.releaseObject", { objectId: result.objectId });
      return [...new Set(listeners.map((l) => l.type).filter((t) => PRESS_EVENTS.has(t)))].sort();
    };
    const elements: ListenerResult["elements"] = [];
    for (const selector of selectors) {
      const types = await typesOf(`document.querySelector(${JSON.stringify(selector)})`);
      if (types && types.length > 0) elements.push({ selector, types });
    }
    return { elements, document: (await typesOf("document")) ?? [] };
  } finally {
    await cdp.detach();
  }
}
