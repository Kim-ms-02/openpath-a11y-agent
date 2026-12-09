// axe-core (pinned in package.json) run inside the page. Used for observations, source decision
// ("도구 알림"), fix rollback, and resolve checks.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { Page } from "playwright";

export const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

let axeSource: string | null = null;
function source(): string {
  axeSource ??= readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
  return axeSource;
}

export type AxeNode = { target: string; html: string; recordOnly: { dataK: string | null } };
export type AxeViolation = { id: string; impact: string | null; help: string; tags: string[]; nodes: AxeNode[] };
export type AxeResult = { version: string; violations: AxeViolation[]; incomplete: { id: string; count: number }[] };

export async function runAxe(page: Page): Promise<AxeResult> {
  const loaded = await page.evaluate(() => typeof (window as unknown as { axe?: unknown }).axe !== "undefined");
  // Evaluated through DevTools, so the page's own script policy does not block it.
  if (!loaded) await page.evaluate(source());
  return page.evaluate(async (tags) => {
    type Raw = {
      testEngine: { version: string };
      violations: { id: string; impact: string | null; help: string; tags: string[]; nodes: { target: unknown[]; html: string }[] }[];
      incomplete: { id: string; nodes: unknown[] }[];
    };
    const axe = (window as unknown as { axe: { run: (ctx: Document, opts: unknown) => Promise<Raw> } }).axe;
    const r = await axe.run(document, { runOnly: { type: "tag", values: tags }, resultTypes: ["violations", "incomplete"] });
    return {
      version: r.testEngine.version,
      violations: r.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        tags: v.tags,
        nodes: v.nodes.map((n) => {
          const target = n.target.map(String).join(" ");
          let dataK: string | null = null;
          try {
            dataK = document.querySelector(target)?.getAttribute("data-k") ?? null;
          } catch {
            dataK = null;
          }
          return { target, html: n.html.slice(0, 200), recordOnly: { dataK } };
        }),
      })),
      incomplete: r.incomplete.map((i) => ({ id: i.id, count: i.nodes.length })),
    };
  }, AXE_TAGS);
}
