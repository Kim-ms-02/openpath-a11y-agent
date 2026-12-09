import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { TASKS, classifyTask, judgeTask, parseTestValues, type LabSnapshot } from "../src/lib/tasks.ts";

const VALUES = { name: "가짜이름", email: "fake@example.test", password: "fakepass1" };
const empty: LabSnapshot = { cart: [], signups: [], checkoutVisits: 0, signupDoneVisits: 0 };

describe("TASKS", () => {
  it("defines the three lab tasks with their start state", () => {
    expect(TASKS.map((t) => t.id)).toEqual([1, 2, 3]);
    expect(TASKS[0].text).toContain("'운동화'");
    expect(TASKS.find((t) => t.id === 2)?.seedCart).toBe(true);
    expect(TASKS.filter((t) => t.seedCart).map((t) => t.id)).toEqual([2]);
  });
});

describe("judgeTask", () => {
  it("task 1: success only when the running shoe is in the cart exactly once", () => {
    expect(judgeTask(1, { ...empty, cart: [{ productId: "shoe", qty: 1 }] }, VALUES).success).toBe(true);
    expect(judgeTask(1, empty, VALUES).success).toBe(false);
    expect(judgeTask(1, { ...empty, cart: [{ productId: "shoe", qty: 2 }] }, VALUES).success).toBe(false);
    expect(judgeTask(1, { ...empty, cart: [{ productId: "bag", qty: 1 }] }, VALUES).success).toBe(false);
  });

  it("task 1: other products in the cart do not change the result", () => {
    const cart = [
      { productId: "bag", qty: 1 },
      { productId: "shoe", qty: 1 },
    ];
    expect(judgeTask(1, { ...empty, cart }, VALUES).success).toBe(true);
  });

  it("task 2: success when the checkout guide page was reached", () => {
    const seeded = { ...empty, cart: [{ productId: "shoe", qty: 1 }] };
    expect(judgeTask(2, { ...seeded, checkoutVisits: 1 }, VALUES).success).toBe(true);
    expect(judgeTask(2, { ...seeded, checkoutVisits: 3 }, VALUES).success).toBe(true);
    expect(judgeTask(2, seeded, VALUES).success).toBe(false);
  });

  it("task 3: needs both the done page and a signup with the test values", () => {
    const signed = { ...empty, signups: [VALUES] };
    expect(judgeTask(3, { ...signed, signupDoneVisits: 1 }, VALUES).success).toBe(true);
    expect(judgeTask(3, signed, VALUES).success).toBe(false);
    expect(judgeTask(3, { ...empty, signupDoneVisits: 1 }, VALUES).success).toBe(false);
  });

  it("task 3: a signup with other values does not count", () => {
    const other = { ...VALUES, email: "someone@example.test" };
    expect(judgeTask(3, { ...empty, signups: [other], signupDoneVisits: 1 }, VALUES).success).toBe(false);
  });

  it("explains the result in plain words", () => {
    expect(judgeTask(2, empty, VALUES).reason).toMatch(/결제 안내/);
  });
});

describe("classifyTask", () => {
  const answers = [
    { number: 6, blocksTask: 2 as const },
    { number: 7, blocksTask: 1 as const },
    { number: 1, blocksTask: null },
  ];

  it("success stays success even if a blocking issue was on", () => {
    expect(classifyTask({ taskId: 1, success: true, enabledIssues: [7], answers }).outcome).toBe("success");
  });

  it("failure with this task's blocking issue on is an expected block, with the cause", () => {
    const r = classifyTask({ taskId: 2, success: false, enabledIssues: [1, 6, 7], answers });
    expect(r.outcome).toBe("expected_block");
    expect(r.blockingIssues).toEqual([6]);
  });

  it("failure without a blocking issue for this task is a failure", () => {
    expect(classifyTask({ taskId: 3, success: false, enabledIssues: [6, 7], answers }).outcome).toBe("failure");
    expect(classifyTask({ taskId: 2, success: false, enabledIssues: [7], answers }).outcome).toBe("failure");
    expect(classifyTask({ taskId: 1, success: false, enabledIssues: [], answers }).outcome).toBe("failure");
  });

  it("flags when the agent claimed success but the code says it failed", () => {
    expect(
      classifyTask({ taskId: 3, success: false, enabledIssues: [], answers, agentClaimedSuccess: true })
        .claimMismatch,
    ).toBe(true);
    expect(
      classifyTask({ taskId: 3, success: true, enabledIssues: [], answers, agentClaimedSuccess: true }).claimMismatch,
    ).toBe(false);
    expect(classifyTask({ taskId: 3, success: false, enabledIssues: [], answers }).claimMismatch).toBe(false);
  });
});

describe("parseTestValues", () => {
  const section = (body: string) => `# 규칙\n\n## 시험용 입력값\n\n설명\n\n\`\`\`test-values\n${body}\n\`\`\`\n`;

  it("reads name, email and password from the fixed section", () => {
    expect(parseTestValues(section("이름: 가짜이름\n이메일: fake@example.test\n비밀번호: fakepass1"))).toEqual(VALUES);
  });

  it("fails when the section or a value is missing", () => {
    expect(() => parseTestValues("# 규칙\n")).toThrow(/시험용 입력값/);
    expect(() => parseTestValues(section("이름: 가짜이름\n이메일: fake@example.test"))).toThrow(/비밀번호/);
    expect(() => parseTestValues(section("이름: \n이메일: a@b.test\n비밀번호: x"))).toThrow(/이름/);
  });

  it("ignores a test-values block outside the section", () => {
    const md = "```test-values\n이름: 다른값\n```\n" + section("이름: 가짜이름\n이메일: fake@example.test\n비밀번호: fakepass1");
    expect(parseTestValues(md).name).toBe("가짜이름");
  });

  it("the real SKILL.md holds fake values only", () => {
    const v = parseTestValues(readFileSync(new URL("../skills/a11y-agent/SKILL.md", import.meta.url), "utf8"));
    expect(v.email).toMatch(/@example\.test$/);
    expect(v.name).toContain("가짜");
    expect(v.password.length).toBeGreaterThanOrEqual(8);
  });
});
