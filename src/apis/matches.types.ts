// 매치, 매치 참가, 코트 타입입니다. DB 컬럼(snake_case)과의 변환은 matches.ts에서 합니다.
// 시각은 모두 ISO 문자열(UTC)입니다. 화면에서 서울 시간으로 바꿔 보여 줍니다.

import type { AgeGroup, Gender } from "./onboarding.types";

/** 매치 유형: 일반, 랭킹, 랠리 */
export type MatchType = "GENERAL" | "RANKING" | "RALLY";

/** 경기 방식: 단식, 랠리, 복식, 혼합복식 */
export type MatchFormat = "SINGLES" | "RALLY" | "DOUBLES" | "MIXED_DOUBLES";

/**
 * 화면에 보여 줄 매치 상태입니다. DB에 저장하지 않고 참가 인원과 시각으로 계산합니다.
 * - RECRUITING: 모집중 (확정 인원이 정원보다 적고 아직 시작 전)
 * - CONFIRMED: 매치 확정 (확정 인원이 정원만큼)
 * - CLOSED: 시작했지만 정원을 못 채움
 * - FINISHED: 끝남
 * - CANCELED: 취소
 */
export type MatchState =
  "RECRUITING" | "CONFIRMED" | "CLOSED" | "FINISHED" | "CANCELED";

/** 내 참가 상태: 수락 대기, 입금 대기, 확정, 거절됨, 취소함, 만료 */
export type ParticipantStatus =
  | "PENDING"
  | "PAYMENT_PENDING"
  | "CONFIRMED"
  | "REJECTED"
  | "CANCELED"
  | "EXPIRED";

/** 참가 경로: 호스트 본인, 신청, 경기 제안 */
export type ParticipantSource = "HOST" | "APPLICATION" | "PROPOSAL";

/** 매치 취소 사유: 날씨, 코트 사정, 인원 미달, 개인 사정, 기타 */
export type CancelReason =
  "WEATHER" | "COURT_CHANGED" | "NOT_ENOUGH_PLAYERS" | "PERSONAL" | "OTHER";

export type Court = {
  id: string;
  name: string;
  /** 서울 자치구. 예: "서초구" */
  district: string;
};

/** 매치 카드 한 장에 필요한 정보입니다. */
export type MatchCard = {
  id: string;
  hostId: string;
  hostNickname: string;
  matchType: MatchType;
  format: MatchFormat;
  startsAt: string;
  endsAt: string;
  courtId: string;
  courtName: string;
  courtDistrict: string;
  /** 예: "3번 코트" */
  courtNote: string | null;
  feePerPerson: number;
  /** 호스트를 포함한 정원 */
  capacity: number;
  /** NTRP 범위. 최대가 null이면 "NTRP 2.5 이상" */
  ntrpMin: number | null;
  ntrpMax: number | null;
  /** 확정 인원 */
  confirmedCount: number;
  /** 확정 + 입금 대기 인원 (자리를 차지한 사람) */
  activeCount: number;
  matchState: MatchState;
  /** 호스트 성별. 동성만 모집할 때 신청 가능 여부를 가립니다. */
  hostGender: Gender | null;
  /** 동성만 모집 */
  sameGenderOnly: boolean;
  /** 모집 인원(남, 여). 성별을 나누지 않으면 null */
  recruitMale: number | null;
  recruitFemale: number | null;
  /** 선호 나이대. 비어 있으면 상관없음 */
  preferredAgeGroups: AgeGroup[];
  /** 모집 마감 시각. 따로 정하지 않으면 시작 시각 */
  recruitClosesAt: string;
  cancelReason: CancelReason | null;
  cancelReasonDetail: string | null;
  canceledAt: string | null;
  courtAddress: string | null;
  courtLatitude: number | null;
  courtLongitude: number | null;
};

/**
 * 인원 미달 단계: 1차 모집 마감(시작 24시간 전)이 지났는데 정원이 안 찬 매치입니다.
 * 모집은 어느 쪽이든 최종 마감(시작 1시간 전)까지 이어집니다.
 * - UNDECIDED: 호스트가 아직 후속 조치를 고르지 않음
 * - EXTENDED: 호스트가 모집 연장을 고름
 */
export type UnderfilledState = "UNDECIDED" | "EXTENDED";

/** 매치 현황·참여 대기 화면의 내 참가 기록 한 줄입니다. */
export type MyMatch = MatchCard & {
  myStatus: ParticipantStatus;
  mySource: ParticipantSource;
  isHost: boolean;
  /** 입금 기한. 결제가 없어져 매치 현황 화면은 쓰지 않습니다(옛 행에만 남아 있음). */
  paymentDueAt: string | null;
  paidAt: string | null;
  /** 상태가 바뀐 시각. 끝난 신청은 이 시각부터 7일 동안만 목록에 나옵니다. */
  statusChangedAt: string;
  /** 인원 미달이 아니면 null */
  underfilledState: UnderfilledState | null;
};

export type OpenMatchFilter = {
  matchType?: MatchType;
  /** 내가 연 매치만 볼 때(경기 제안 시트의 '내가 연 매치에서 고르기') */
  hostId?: string;
};

/** 경기에 확정된 참가자 한 명 (결과 입력의 상대 이름과 복식 파트너 고르기) */
export type MatchPlayer = {
  userId: string;
  nickname: string;
};
