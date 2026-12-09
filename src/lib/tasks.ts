// Lab task definitions, success judgment, and outcome classification (pure functions).
// Success is decided here from the lab's server-side records, never from the agent's finish.
import type { CartLine, Signup } from "./lab/state.ts";

export type TaskId = 1 | 2 | 3;

export type TaskDef = {
  id: TaskId;
  text: string;
  startPath: string;
  /** Task 2 starts with one running shoe already in the cart. */
  seedCart: boolean;
};

export const TASKS: TaskDef[] = [
  {
    id: 1,
    text: "'운동화'를 검색해 검색 결과의 운동화 상품을 장바구니에 담기",
    startPath: "/lab",
    seedCart: false,
  },
  {
    id: 2,
    text: "장바구니에서 결제하기 버튼까지 가기(실제 결제 없음)",
    startPath: "/lab",
    seedCart: true,
  },
  {
    id: 3,
    text: "회원가입 입력칸을 채우고 제출하기",
    startPath: "/lab",
    seedCart: false,
  },
];

/** What the runner reads from the lab's local-only state address after a run. */
export type LabSnapshot = {
  cart: CartLine[];
  signups: Signup[];
  checkoutVisits: number;
  signupDoneVisits: number;
};

/** Test input values; the caller reads them from the fixed section of SKILL.md. */
export type TestValues = Signup;

export type Judgment = { success: boolean; reason: string };

/** The product task 1 asks for: the running shoe in the search results. */
const TASK1_PRODUCT = "shoe";

export function judgeTask(taskId: TaskId, snap: LabSnapshot, values: TestValues): Judgment {
  switch (taskId) {
    case 1: {
      const qty = snap.cart.find((l) => l.productId === TASK1_PRODUCT)?.qty ?? 0;
      return qty === 1
        ? { success: true, reason: "장바구니에 러닝 운동화 1개가 있음" }
        : { success: false, reason: `장바구니의 러닝 운동화가 ${qty}개 (1개여야 함)` };
    }
    case 2:
      return snap.checkoutVisits > 0
        ? { success: true, reason: "결제 안내 페이지 도착 기록이 있음" }
        : { success: false, reason: "결제 안내 페이지 도착 기록이 없음" };
    case 3: {
      const signed = snap.signups.some(
        (s) => s.name === values.name && s.email === values.email && s.password === values.password,
      );
      const arrived = snap.signupDoneVisits > 0;
      if (signed && arrived) return { success: true, reason: "시험용 값으로 가입 기록이 있고 가입 완료 페이지에 도착함" };
      const missing = [!signed && "시험용 값으로 된 가입 기록", !arrived && "가입 완료 페이지 도착 기록"].filter(Boolean);
      return { success: false, reason: `${missing.join("과 ")}이 없음` };
    }
  }
}

export type TaskOutcome = "success" | "expected_block" | "failure";

/** One entry per planted issue, from tests/fixtures/lab-answers.json. */
export type BlockingAnswer = { number: number; blocksTask: TaskId | null };

export function classifyTask(input: {
  taskId: TaskId;
  success: boolean;
  enabledIssues: number[];
  answers: BlockingAnswer[];
  agentClaimedSuccess?: boolean;
}): { outcome: TaskOutcome; blockingIssues: number[]; claimMismatch: boolean } {
  const blockingIssues = input.answers
    .filter((a) => a.blocksTask === input.taskId && input.enabledIssues.includes(a.number))
    .map((a) => a.number);
  const outcome: TaskOutcome = input.success ? "success" : blockingIssues.length > 0 ? "expected_block" : "failure";
  return {
    outcome,
    blockingIssues: input.success ? [] : blockingIssues,
    claimMismatch: input.agentClaimedSuccess === true && !input.success,
  };
}
