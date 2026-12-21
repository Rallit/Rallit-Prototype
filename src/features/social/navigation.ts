// 받은 제안 상세에서 [거절하기]를 누르고 받은 제안 목록(PLY-01-03)으로 돌아갈 때 넘기는 경로 상태입니다.
// 목록은 이 상태를 읽어 "매치 제안을 거절했어요" 스낵바와 [취소](거절 되돌리기)를 보여 줍니다.

export type RejectedProposalState = { rejectedProposalId: string };
export type RejectedProposalRouteState = RejectedProposalState & {
  back: BackTarget;
};

export function readRejectedProposal(
  state: unknown,
): RejectedProposalState | null {
  if (
    typeof state !== "object" ||
    state === null ||
    !("rejectedProposalId" in state) ||
    typeof state.rejectedProposalId !== "string"
  ) {
    return null;
  }
  return { rejectedProposalId: state.rejectedProposalId };
}

// 매치 제안 화면(PLY-02-02)으로 들어갈 때 넘기는 경로 상태입니다.
// 제안을 보내면 returnTo 화면으로 돌아가 "<닉네임>님에게 경기를 제안했어요" 토스트(PLY-02-04)를 띄웁니다.
// 없으면 소셜 첫 화면으로 돌아갑니다.

export type ProposeReturnState = {
  returnTo: string;
  parentBack?: BackTarget;
};

export function readProposeReturn(state: unknown): string | null {
  if (
    typeof state !== "object" ||
    state === null ||
    !("returnTo" in state) ||
    typeof state.returnTo !== "string" ||
    !state.returnTo.startsWith("/") ||
    state.returnTo.startsWith("//")
  ) {
    return null;
  }
  return state.returnTo;
}

// 뒤로 가기가 갈 곳입니다. 기록을 몇 칸 돌아갈지(숫자), 또는 앞에 앱 기록이 없어
// 소셜 첫 화면으로 갈지("home")입니다.
// 받은 제안 상세나 매치 제안 화면은 일을 마치면 자기 기록을 부모 화면(받은 제안 목록, 플레이어 찾기)으로
// 바꿉니다(replace). 그러면 같은 부모 화면이 기록에 두 번 쌓이므로, 부모 화면의 뒤로 가기는 한 칸 더 돌아가야
// 원래 부모 화면의 이전 화면으로 갑니다.
// - 부모 화면은 자식 화면을 열 때 자기 뒤로 가기를 parentBack으로 넘깁니다.
// - 자식 화면은 부모 화면으로 바꿀 때 replacedParentBack으로 계산한 값을 back으로 넘깁니다.

export type BackTarget = number | "home";

function readBackValue(
  state: unknown,
  key: "back" | "parentBack",
): BackTarget | null {
  if (typeof state !== "object" || state === null || !(key in state)) {
    return null;
  }
  const value: unknown = (state as Record<string, unknown>)[key];
  if (value === "home") return "home";
  if (typeof value === "number" && Number.isInteger(value) && value >= 1) {
    return value;
  }
  return null;
}

/** 자식 화면이 받은 부모 화면의 뒤로 가기. 부모 화면에서 열지 않았으면 null */
export function readParentBack(state: unknown): BackTarget | null {
  return readBackValue(state, "parentBack");
}

/** 이 화면의 뒤로 가기: 경로 상태의 back이 있으면 그 값, 없으면 첫 기록인지로 정합니다. */
export function ownBackTarget(
  state: unknown,
  isFirstEntry: boolean,
): BackTarget {
  return readBackValue(state, "back") ?? (isFirstEntry ? "home" : 1);
}

/** 자식 화면이 자기 기록을 부모 화면으로 바꿀 때, 부모 화면이 가질 뒤로 가기 */
export function replacedParentBack(
  parentBack: BackTarget | null,
  isFirstEntry: boolean,
): BackTarget {
  if (parentBack === null) return isFirstEntry ? "home" : 1;
  return parentBack === "home" ? "home" : parentBack + 1;
}
