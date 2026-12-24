// 홈(매치 찾기) 필터와 매치 상세 화면의 타입입니다. DB 컬럼(snake_case)과의 변환은 home.ts에서 합니다.

import type {
  MatchCard,
  MatchFormat,
  ParticipantSource,
  ParticipantStatus,
} from "./matches.types";
import type { Gender, Ntrp } from "./onboarding.types";

/** 홈 목록 정렬: 추천순(내 활동 지역과 NTRP에 맞는 매치 먼저), 가장 빠른 순 */
export type HomeSort = "RECOMMENDED" | "EARLIEST";

/** 홈 목록 필터. 비어 있는 값은 거르지 않습니다. */
export type HomeFilter = {
  sort: HomeSort;
  /** 서울 날짜 여러 개(14개까지). 예: ["2026-12-23", "2026-12-26"] */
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

/** 조건 시트에서 고르는 값: 매치 유형, 동성만, 실력 범위 */
export type HomeCondition = Pick<
  HomeFilter,
  "formats" | "sameGenderOnly" | "ntrpMin" | "ntrpMax"
>;

/** DB에 저장해 둔 홈 필터 */
export type SavedHomeFilter = {
  /** 홈에 들어올 때 되살리는 필터. 조건(HomeCondition)은 되살리지 않고 비워 둡니다. */
  filter: HomeFilter;
  /** 조건 시트에서 마지막으로 적용한 조건. [이전 설정 불러오기]로만 씁니다. 없으면 null */
  lastCondition: HomeCondition | null;
};

/** 홈 목록의 한 쪽 */
export type HomeMatchPage = {
  matches: MatchCard[];
  /** 다음 쪽이 더 있는지 */
  hasMore: boolean;
};

/** 종료 매치(MCH-05-00) 한 건: 끝났고 결과가 아직 확정되지 않은 내 경기 */
export type FinishedMatch = Pick<
  MatchCard,
  | "matchType"
  | "format"
  | "startsAt"
  | "endsAt"
  | "courtName"
  | "feePerPerson"
  | "ntrpMin"
  | "ntrpMax"
  | "sameGenderOnly"
  | "hostGender"
> & {
  matchId: string;
  /** 기록이 확정되는 시각(끝나고 72시간 뒤) */
  closesAt: string;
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
  /** 남은 자리 계산에만 씁니다(모집 성별 인원이 다 찼는지). */
  gender: Gender | null;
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
