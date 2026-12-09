// v0.1 dry run: the three lab tasks with fixed key sequences, no Claude.
// Records element numbers, sweeps, axe-core and the task judgment, so measurements and judgments
// can be checked by hand. Needs the lab running in built mode (`npm run build && npm start`).
// Usage: npm run dryrun
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "playwright";
import { TASKS, classifyTask, judgeTask, parseTestValues, type TaskId, type TaskOutcome } from "../src/lib/tasks.ts";
import { runAxe, type AxeResult } from "./axe.ts";
import { launchBrowser, newPage, pressKey, readFocus, typeText, waitForSettle } from "./browser.ts";
import { createRegistry, idOf, pageKey, registerScan } from "./elementRegistry.ts";
import type { AllowedKey } from "./keys.ts";
import { focusedSelector, scanPage } from "./scan.ts";
import { runSweep, type SweepResult } from "./sweep.ts";

const BASE = "http://127.0.0.1:3000";
const ANSWERS = JSON.parse(readFileSync(new URL("../tests/fixtures/lab-answers.json", import.meta.url), "utf8")) as {
  issues: { number: number; blocksTask: TaskId | null; hidden: boolean; location: "page" | { key: string }[] }[];
};
// Fake test values come only from the fixed section of SKILL.md (CLAUDE.md principle 6).
const DRY_RUN_VALUES = parseTestValues(readFileSync(new URL("../skills/a11y-agent/SKILL.md", import.meta.url), "utf8"));

type Action = { key: AllowedKey } | { type: string };
const tab = (n: number): Action[] => Array.from({ length: n }, () => ({ key: "Tab" as const }));
const key = (k: AllowedKey): Action => ({ key: k });

// The same fixed key sequence runs on both versions; only the outcome should differ.
const SCRIPTS: Record<TaskId, Action[]> = {
  1: [...tab(2), key("Enter"), ...tab(5), { type: "운동화" }, key("Enter"), ...tab(5), key("Enter"), key("Escape"), key("Enter")],
  2: [...tab(4), key("Enter"), ...tab(5), key("Enter")],
  3: [
    ...tab(3), key("Enter"), ...tab(5),
    { type: DRY_RUN_VALUES.name }, key("Tab"), { type: DRY_RUN_VALUES.email }, key("Tab"), { type: DRY_RUN_VALUES.password },
    key("Tab"), key("Enter"),
  ],
};

const VERSIONS = {
  clean: { issues: [] as number[], promptTest: false },
  // Development problem version: hidden issues (2, 10) stay off until v1.0.
  problem: { issues: ANSWERS.issues.filter((i) => !i.hidden).map((i) => i.number), promptTest: true },
};
type Version = keyof typeof VERSIONS;

const EXPECTED: Record<Version, Record<TaskId, TaskOutcome>> = {
  clean: { 1: "success", 2: "success", 3: "success" },
  problem: { 1: "expected_block", 2: "expected_block", 3: "success" },
};

async function api(method: string, path: string, body?: unknown) {
  const r = await fetch(BASE + path, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.ok) throw new Error(`${method} ${path} → ${r.status}`);
  return r.json();
}

type Visit = { pageId: string; url: string; popup: boolean; newIds: number; sweep?: SweepResult["signals"] & { presses: number }; axe: { id: string; keys: (string | null)[] }[]; sweepRaw?: SweepResult; axeRaw: AxeResult };

async function runTask(page: Page, taskId: TaskId, version: Version) {
  const task = TASKS.find((t) => t.id === taskId)!;
  await api("PUT", "/api/lab/config", VERSIONS[version]);
  await api("POST", "/api/lab/reset", { seedCart: task.seedCart });
  const reg = createRegistry();
  const visits: Visit[] = [];
  const swept = new Set<string>();
  let lastKey = "";
  let lastPopup = false;

  async function observe() {
    const candidates = await scanPage(page);
    const popup = candidates.some((c) => c.role === "dialog" || c.role === "alertdialog" || c.tag === "dialog");
    const k = pageKey(page.url());
    if (k === lastKey && popup === lastPopup) {
      registerScan(reg, page.url(), candidates); // later elements on the same screen
      return;
    }
    const reg1 = registerScan(reg, page.url(), candidates);
    let sweepRaw: SweepResult | undefined;
    // Sweep only on first entry to a page and when a popup newly appears (agent.md).
    // Not after a popup closes: that re-sweep is planned for v0.2 and must not move the focus.
    const firstEntry = !swept.has(k);
    const popupAppeared = popup && !lastPopup && k === lastKey;
    if (firstEntry || popupAppeared) {
      sweepRaw = await runSweep(page);
      swept.add(k);
    }
    const axeRaw = await runAxe(page);
    visits.push({
      pageId: reg1.pageId,
      url: page.url(),
      popup,
      newIds: reg1.added.length,
      sweep: sweepRaw && { ...sweepRaw.signals, presses: sweepRaw.sweep.presses },
      axe: axeRaw.violations.map((v) => ({ id: v.id, keys: v.nodes.map((n) => n.recordOnly.dataK) })),
      sweepRaw,
      axeRaw,
    });
    lastKey = k;
    lastPopup = popup;
  }

  await page.goto(BASE + task.startPath);
  await waitForSettle(page);
  await observe();
  const steps: { n: number; action: string; focus: string; id: string | null; url: string }[] = [];
  let presses = 0;
  for (const [i, a] of SCRIPTS[taskId].entries()) {
    if ("key" in a) {
      await pressKey(page, a.key);
      presses++;
    } else {
      await typeText(page, a.type);
      presses++;
    }
    await observe();
    const f = await readFocus(page);
    const s = f.inPage ? await focusedSelector(page) : null;
    steps.push({
      n: i + 1,
      action: "key" in a ? a.key : `type "${a.type}"`,
      focus: f.inPage ? `${f.role} "${f.name ?? ""}"${f.inDialog ? " [팝업]" : ""}` : "(페이지 밖/본문)",
      id: s ? idOf(reg, page.url(), s) : null,
      url: new URL(page.url()).pathname,
    });
  }
  const snapshot = await api("GET", "/api/lab/state");
  const judgment = judgeTask(taskId, snapshot, DRY_RUN_VALUES);
  const answers = ANSWERS.issues.map((a) => ({ number: a.number, blocksTask: a.blocksTask }));
  const cls = classifyTask({ taskId, success: judgment.success, enabledIssues: VERSIONS[version].issues, answers });
  return { taskId, version, presses, steps, visits, judgment, ...cls, expected: EXPECTED[version][taskId] };
}

/** Which enabled answer issues the code alone (sweep signals + axe-core) pointed at, by element key. */
function codeHits(result: Awaited<ReturnType<typeof runTask>>) {
  const keyToIssue = new Map<string, number>();
  for (const a of ANSWERS.issues) if (a.location !== "page") for (const l of a.location) keyToIssue.set(l.key, a.number);
  const hits = new Map<number, Set<string>>();
  const add = (n: number | undefined, how: string) => {
    if (n === undefined || !VERSIONS[result.version].issues.includes(n)) return;
    (hits.get(n) ?? hits.set(n, new Set()).get(n)!).add(how);
  };
  for (const v of result.visits) {
    for (const a of v.axe) {
      if (a.id === "html-has-lang") add(5, "axe html-has-lang");
      for (const k of a.keys) if (k) add(keyToIssue.get(k), `axe ${a.id}`);
    }
    const sw = v.sweepRaw;
    if (!sw) continue;
    const keyOf = (sel: string) => sw.candidates.find((c) => c.selector === sel)?.dataK ?? undefined;
    for (const u of sw.signals.unreachable) add(keyToIssue.get(keyOf(u) ?? ""), "도달 못 함");
    if (sw.signals.trapSuspected && sw.dialogSelector) add(keyToIssue.get(keyOf(sw.dialogSelector) ?? ""), "갇힘 의심");
    if (sw.signals.orderJumps.signal) {
      // Groups whose box contains the elements of a jump (selectors may be ids, not paths).
      const rectOf = (sel: string) => sw.candidates.find((c) => c.selector === sel)?.rect;
      const inside = (r: { x: number; y: number; width: number; height: number } | undefined, g: { x: number; y: number; width: number; height: number }) =>
        !!r && r.x >= g.x && r.y >= g.y && r.x + r.width <= g.x + g.width && r.y + r.height <= g.y + g.height;
      for (const g of sw.candidates.filter((c) => c.kinds.includes("group"))) {
        if (sw.signals.orderJumps.jumps.some((j) => inside(rectOf(j.from), g.rect) && inside(rectOf(j.to), g.rect))) {
          add(keyToIssue.get(g.dataK ?? ""), "이동 순서 튐");
        }
      }
    }
  }
  return [...hits.entries()].sort((a, b) => a[0] - b[0]).map(([n, how]) => `문제 ${n}(${[...how].join(", ")})`);
}

async function main() {
  try {
    await fetch(BASE + "/lab");
  } catch {
    console.error("시험용 사이트가 켜져 있지 않습니다. 먼저 `npm run build && npm start`를 실행하세요.");
    process.exit(1);
  }
  const browser = await launchBrowser();
  const page = await newPage(browser);
  const results = [];
  try {
    for (const version of ["clean", "problem"] as const) {
      for (const taskId of [1, 2, 3] as const) results.push(await runTask(page, taskId, version));
    }
  } finally {
    await api("PUT", "/api/lab/config", { issues: [], promptTest: false });
    await api("POST", "/api/lab/reset", { seedCart: false });
    await browser.close();
  }

  const dir = join("runs", "v0.1-dryrun");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, JSON.stringify(results.map(({ visits, ...r }) => ({ ...r, visits: visits.map(({ sweepRaw, axeRaw, ...v }) => ({ ...v, sweepSteps: sweepRaw?.details, axeVersion: axeRaw.version })) })), null, 2));

  let allOk = true;
  for (const r of results) {
    const ok = r.outcome === r.expected;
    allOk &&= ok;
    console.log(`\n[${r.version === "clean" ? "깨끗" : "문제"}] 과제 ${r.taskId}: ${r.outcome}${r.blockingIssues.length ? ` (막은 문제 ${r.blockingIssues.join(",")})` : ""} | 기대 ${r.expected} ${ok ? "✓" : "✗"} | 입력 ${r.presses}번 | ${r.judgment.reason}`);
    for (const v of r.visits) {
      const s = v.sweep;
      const sig = s
        ? `점검 ${s.presses}번 · 갇힘 ${s.trapSuspected ? "켜짐" : "-"} · 도달 못 함 ${s.unreachable.length} · 순서 튐 ${s.orderJumps.count}${s.orderJumps.signal ? "(켜짐)" : ""} · 표시 없음 ${s.focusVisible.filter((f) => f.result === "not_visible").length}`
        : "점검 없음(이미 점검한 화면)";
      console.log(`   ${v.pageId} ${new URL(v.url).pathname}${v.popup ? " [팝업]" : ""} 새 번호 ${v.newIds} | ${sig} | axe ${v.axe.map((a) => a.id).join(",") || "0건"}`);
    }
    const hits = codeHits(r);
    if (r.version === "problem") console.log(`   코드 신호·axe가 짚은 정답 문제: ${hits.join(" / ") || "없음"}`);
  }
  console.log(`\n기록: ${file}`);
  console.log(allOk ? "모든 과제 결과가 기대와 같습니다." : "기대와 다른 과제가 있습니다.");
  process.exit(allOk ? 0 : 1);
}

await main();
