// 경기 제안 타입입니다. DB와의 변환은 proposals.ts에서 합니다.
import type { MatchFormat, MatchType } from "./matches.types";
import type { AgeGroup, Gender, Ntrp } from "./onboarding.types";

/** 응답 대기, 수락, 거절됨, 기한 만료, 취소 */
export type ProposalStatus =
  "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED" | "CANCELED";

/** 내가 연 매치에서 고르기, 새로 입력 */
export type ProposalMode = "EXISTING_MATCH" | "NEW_MATCH";

export type ProposalDirection = "RECEIVED" | "SENT";

/** 제안한 경기의 참가자 한 명 (받은 제안 상세의 참가자 정보) */
export type ProposalParticipant = {
  userId: string;
  nickname: string;
  ntrp: Ntrp | null;
  /** 테니스 시작 연월 "2024-03" */
  tennisStartedOn: string | null;
  monthRank: number | null;
  isHost: boolean;
};

/** 소셜 화면의 받은 제안·보낸 제안 한 줄입니다. */
export type MatchProposal = {
  id: string;
  direction: ProposalDirection;
  status: ProposalStatus;
  mode: ProposalMode;
  /** 상대(받은 제안이면 보낸 사람, 보낸 제안이면 받는 사람) */
  counterpartId: string;
  counterpartNickname: string;
  counterpartNtrp: Ntrp | null;
  counterpartTennisStartedOn: string | null;
  counterpartMonthRank: number | null;
  counterpartGender: Gender | null;
  counterpartAgeGroup: AgeGroup | null;
  senderId: string;
  /** '새로 입력' 제안은 수락하기 전까지 null */
  matchId: string | null;
  matchType: MatchType;
  format: MatchFormat;
  startsAt: string;
  endsAt: string;
  courtId: string;
  courtName: string;
  courtDistrict: string;
  courtAddress: string | null;
  courtNote: string | null;
  feePerPerson: number;
  ntrpMin: number | null;
  ntrpMax: number | null;
  /** 호스트를 포함한 정원 */
  capacity: number;
  /** 자리를 차지한 인원. '새로 입력' 제안은 수락 전까지 보낸 사람 1명 */
  activeCount: number;
  /** 기존 매치의 모집 마감 시각. '새로 입력' 제안은 null */
  recruitClosesAt: string | null;
  /** 참가자. 호스트가 먼저 옵니다. */
  participants: ProposalParticipant[];
  message: string | null;
  /** 응답 기한: 제안 후 24시간과 경기 시작 1시간 전 중 이른 시각 */
  respondBy: string;
  respondedAt: string | null;
  createdAt: string;
};

type SendProposalBase = {
  receiverId: string;
  /** 한 줄 메시지 (50자까지) */
  message?: string;
};

export type SendProposalInput =
  | (SendProposalBase & { mode: "EXISTING_MATCH"; matchId: string })
  | (SendProposalBase & {
      mode: "NEW_MATCH";
      startsAt: string;
      endsAt: string;
      courtId: string;
      courtNote?: string;
      format: MatchFormat;
      feePerPerson: number;
      /** 랭킹 매치로 제안 (랠리는 랭킹 매치가 될 수 없습니다) */
      isRanking: boolean;
    });

/** 수락하면 결제 없이 바로 참가 확정입니다. */
export type AcceptProposalResult = {
  matchId: string;
  /** 같은 시간대라 자동 취소된 내 수락 대기 신청 수 */
  canceledApplicationCount: number;
};
