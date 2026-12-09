// Measurement thresholds (agent.md "측정 기준"). Design values informed by WCAG 2.2, not WCAG numbers.
// Claude never changes these. Reasons are shown on screen and in the README, so they are in Korean.

export type Threshold = { value: number; reason: string };

export const MEASURE = {
  sweepMaxPresses: {
    value: 40,
    reason: "시험용 사이트는 페이지마다 Tab 이동 요소를 15개 이하로 두므로, 40번이면 한 바퀴를 넉넉히 돈다.",
  },
  popupSweepPresses: {
    value: 20,
    reason: "팝업이 떠 있으면 처음 요소로 돌아와도 멈추지 않고 20번 눌러, 그동안 한 번도 팝업 밖으로 나가지 않으면 갇힘 의심으로 본다.",
  },
  upJumpMinPx: {
    value: 8,
    reason: "다음 요소가 지금 요소보다 완전히 위 줄에 있고 8px 넘게 올라갈 때만 '위로 크게 올라감'으로 센다. 글자 기준선 차이 같은 작은 흔들림은 세지 않는다.",
  },
  sameRowOverlap: {
    value: 0.5,
    reason: "두 요소가 세로로 작은 쪽 높이의 절반 이상 겹치면 같은 줄로 본다. 크기가 다른 로고와 메뉴 링크도 한 줄로 묶인다.",
  },
  leftJumpMinPx: {
    value: 8,
    reason: "같은 줄에서 다음 요소의 가운데가 8px 넘게 왼쪽에 있을 때만 '왼쪽으로 감'으로 센다.",
  },
  orderJumpSignalMin: {
    value: 2,
    reason: "한 번 튀는 것은 화면 배치상 흔히 있을 수 있어, 한 페이지에서 2번 이상일 때 신호로 본다.",
  },
  focusPixelDiffMin: {
    value: 0.003,
    reason: "스타일 값이 바뀌지 않을 때, 포커스 전후 요소 주변(16px 여백) 스크린샷에서 바뀐 픽셀 비율이 0.3% 이상이면 포커스 표시가 있다고 본다. 시험용 사이트 밖의 시험 페이지(tests/fixtures/focus-styles.html)에서 표시 없음 3종은 3번 모두 0.00%, 가장 약한 표시(옅은 회색 1px 선)는 1.36%였다. 더 큰 요소에서는 같은 선이 차지하는 비율이 작아지므로 여유를 두고 0.3%로 정했다(v0.1 11단계).",
  },
} satisfies Record<string, Threshold>;
