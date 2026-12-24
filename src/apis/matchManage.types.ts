// 내가 연 매치(참가 신청자 관리, 매치 취소, 인원 미달 결정) 타입입니다.
// DB 컬럼(snake_case)과의 변환은 matchManage.ts에서 합니다.

import type {
  CancelReason,
  ParticipantSource,
  ParticipantStatus,
} from "./matches.types";
import type { Gender } from "./onboarding.types";

/** 매치에 신청했거나 참가한 사람 한 명 (새 신청 카드, 참가자 목록) */
export type MatchApplicant = {
  userId: string;
  nickname: string;
  gender: Gender | null;
  /** "3.0", "4.0+" */
  ntrp: string | null;
  /** 테니스 시작 연월일 "2023-03-01" */
  tennisStartedOn: string | null;
  status: ParticipantStatus;
  source: ParticipantSource;
  /** 신청한 시각(수락 대기) 또는 상태가 바뀐 시각 */
  statusChangedAt: string;
};

export type CancelMatchInput = {
  matchId: string;
  reason: CancelReason;
  /** 기타(직접 입력)일 때만. 100자 이내 */
  detail?: string;
};

/**
 * 인원 미달 결정
 * - EXTEND: 최종 마감(시작 1시간 전)까지 모집 계속
 * - PROCEED: 지금 확정된 인원으로 진행(정원을 줄여 매치 확정)
 * 매치 취소는 cancelMatch로 합니다.
 */
export type UnderfilledDecision = "EXTEND" | "PROCEED";
