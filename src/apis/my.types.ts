// 마이 탭(내 프로필, 프로필 수정, 설정, 지난 매치) 타입입니다. DB와의 변환은 my.ts에서 합니다.
import type { SocialProvider } from "./auth.types";
import type { MatchCard, ParticipantStatus } from "./matches.types";
import type { AgeGroup, Gender, Ntrp } from "./onboarding.types";
import type { PointOutcome } from "./rankings.types";

/**
 * 지난 매치 목록에서 보여 줄 상태입니다.
 * - FINISHED: 완료 (끝난 매치에 확정 참가)
 * - CANCELED: 취소 (매치가 취소될 때 참가 중이었거나 내가 연 매치)
 * - ONGOING: 진행중 (내가 연 매치 가운데 아직 끝나지 않은 것)
 */
export type MatchHistoryState = "FINISHED" | "CANCELED" | "ONGOING";

/** 지난 매치 한 줄입니다. */
export type MatchHistoryItem = MatchCard & {
  isHost: boolean;
  /** 내 참가 상태. 내가 연 매치인데 참가 기록이 없으면 null */
  myStatus: ParticipantStatus | null;
  historyState: MatchHistoryState;
};

/** 프로필 수정(MY-01-03)에서 저장하는 기본 정보입니다. 사진은 저장하지 않습니다. */
export type MyProfileInput = {
  nickname: string;
  gender: Gender;
  ageGroup: AgeGroup;
  /** 테니스 시작 연월. 예: "2024-03" */
  tennisStartedOn: string;
  ntrp: Ntrp;
};

/** 설정의 내 계정 정보입니다. 본인에게만 보여 줍니다. */
export type MyAccount = {
  provider: SocialProvider | null;
  email: string | null;
  /** 가입 시각 */
  createdAt: string | null;
};

/** 지난 매치 상세의 내 포인트 기록입니다. */
export type MyMatchPoints = {
  outcome: PointOutcome;
  points: number;
};
