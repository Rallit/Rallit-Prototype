// 홈(매치 찾기) 필터와 매치 상세 화면의 타입입니다. DB 컬럼(snake_case)과의 변환은 home.ts에서 합니다.

import type {
  MatchCard,
  MatchFormat,
  ParticipantSource,
  ParticipantStatus,
} from "./matches.types";
import type { Ntrp } from "./onboarding.types";

/** 홈 목록 정렬: 추천순(내 선호와 맞는 순), 가장 빠른 매치순 */
export type HomeSort = "RECOMMENDED" | "EARLIEST";

/** 홈 목록 필터. 비어 있는 값은 거르지 않습니다. */
export type HomeFilter = {
  sort: HomeSort;
  /** 서울 날짜 여러 개. 예: ["2026-12-23", "2026-12-26"] */
  dates: string[];
  /** 시작·종료 시각(정각, 0~24). 둘 다 있거나 둘 다 null입니다. */
  startHour: number | null;
  endHour: number | null;
  /** 서울 자치구 3개까지 */
  districts: string[];
  formats: MatchFormat[];
  /** 내 성별과 같은 동성 매치만 */
  sameGenderOnly: boolean;
  /** 희망 플레이어 실력(NTRP). null이면 끝을 정하지 않음 */
  ntrpMin: number | null;
  ntrpMax: number | null;
  rankingOnly: boolean;
};

/** 일시 시트에 저장한 시간대 하나 */
export type SavedTimeRange = {
  id: string;
  startHour: number;
  endHour: number;
};

/** 매치 상세의 참가자 카드 한 장 (확정·입금 대기 참가자) */
export type MatchParticipant = {
  userId: string;
  nickname: string;
  ntrp: Ntrp | null;
  /** 테니스 시작 연월. 예: "2024-03" */
  tennisStartedOn: string | null;
  isHost: boolean;
};

/** 이 매치에서 내 참가 기록. 없으면 null */
export type MyParticipation = {
  status: ParticipantStatus;
  source: ParticipantSource;
};

/** 매치를 연 방식: 호스트가 공개 모집으로 열었는지, 제안을 받아들여 잡혔는지 */
export type MatchOrigin = "HOST" | "PROPOSAL";

/** 매치 상세의 매치 정보. 공개 모집 매치(HOST)에만 신청할 수 있어서 연 방식을 함께 둡니다. */
export type MatchDetail = MatchCard & { origin: MatchOrigin };
