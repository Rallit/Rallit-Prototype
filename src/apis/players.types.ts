// 플레이어 공개 프로필, 추천, 후기 타입입니다. DB와의 변환은 players.ts에서 합니다.
// 다른 사용자에게 보이는 정보만 담습니다. 이메일은 여기에 없습니다.
// 성별·연령대는 동성 매치와 선호 나이대를 가리려고 공개 프로필에도 둡니다.
import type { MatchFormat, MatchType } from "./matches.types";
import type { AgeGroup, Gender, Ntrp } from "./onboarding.types";
import type { PointOutcome } from "./rankings.types";

/** 선호 시간대: 평일 오전, 평일 오후, 주말 오전, 주말 오후 */
export type TimeSlot =
  | "WEEKDAY_MORNING"
  | "WEEKDAY_AFTERNOON"
  | "WEEKEND_MORNING"
  | "WEEKEND_AFTERNOON";

/**
 * 함께 친 사람 후기 태그
 * 시간 약속을 잘 지켜요, 랠리를 길게 해줘요, 매너가 좋아요, 실력이 비슷해요,
 * 친절하게 알려줘요, 같이 치면 재밌어요
 */
export type ReviewTag =
  | "PUNCTUAL"
  | "LONG_RALLY"
  | "GOOD_MANNERS"
  | "SIMILAR_LEVEL"
  | "KIND_TEACHER"
  | "FUN_TO_PLAY";

export type PlayerProfile = {
  userId: string;
  nickname: string;
  ntrp: Ntrp | null;
  /** 테니스 시작 연월. 예: "2024-03" */
  tennisStartedOn: string | null;
  onboardingCompleted: boolean;
  /** 서울 자치구 1~3개. 예: ["마포구", "서대문구"] */
  activityDistricts: string[];
  preferredTimeSlots: TimeSlot[];
  preferredFormats: MatchFormat[];
  /** 경기 제안 받기 */
  acceptsProposals: boolean;
  /** 프로필 완성 화면을 저장했는지. false면 소셜 첫 화면에 배너를 보여 줍니다. */
  profileCompleted: boolean;
  gender: Gender | null;
  ageGroup: AgeGroup | null;
  /** 동성끼리만 매칭 */
  sameGenderOnly: boolean;
};

/** 프로필 완성 화면에서 저장하는 값입니다. NTRP는 온보딩 값을 그대로 씁니다. */
export type PlayerProfileInput = {
  activityDistricts: string[];
  preferredTimeSlots: TimeSlot[];
  preferredFormats: MatchFormat[];
  acceptsProposals: boolean;
};

/**
 * 온보딩 4단계(ONB-04)와 프로필 수정(MY-01-03)에서 저장하는 선호 조건입니다.
 * acceptsProposals를 비우면 지금 값을 그대로 둡니다.
 */
export type PlayerPreferencesInput = {
  activityDistricts: string[];
  preferredTimeSlots: TimeSlot[];
  preferredFormats: MatchFormat[];
  sameGenderOnly: boolean;
  acceptsProposals?: boolean;
};

/** 경기 제안을 받는 플레이어와 나와 맞는 이유입니다. */
export type ProposalPlayer = {
  userId: string;
  nickname: string;
  ntrp: Ntrp | null;
  tennisStartedOn: string | null;
  activityDistricts: string[];
  preferredTimeSlots: TimeSlot[];
  preferredFormats: MatchFormat[];
  /** 이번 달 순위. 이번 달 경기가 없으면 null */
  monthRank: number | null;
  /** 실력 비슷: NTRP 차이 0.5 이하 */
  similarLevel: boolean;
  /** 같은 지역: 활동 지역이 하나 이상 겹침 (내 프로필이 미완성이면 항상 false) */
  sameArea: boolean;
  /** 시간 맞음: 선호 시간대가 하나 이상 겹침 (내 프로필이 미완성이면 항상 false) */
  timeMatch: boolean;
};

/** 최근 함께 친 사람: 내 최근 경기 5개의 다른 참가자 */
export type RecentPartner = {
  userId: string;
  nickname: string;
  ntrp: Ntrp | null;
  tennisStartedOn: string | null;
  acceptsProposals: boolean;
  monthRank: number | null;
  lastPlayedAt: string;
};

/** 플레이어 프로필 화면의 숫자입니다. */
export type PlayerStats = {
  userId: string;
  monthRank: number | null;
  monthPoints: number;
  /** 지난달 같은 시점 대비 순위 변동. 양수면 올라감, 비교할 순위가 없으면 null */
  monthRankChange: number | null;
  monthWins: number;
  monthLosses: number;
  /** 이번 달 참여 경기 수 (일반·랠리 매치 포함) */
  monthMatches: number;
  weekRank: number | null;
  weekPoints: number;
  /** 지난달 최종 순위 ("10월 3위" 배지) */
  lastMonthRank: number | null;
  /** 나와의 전적 (내 기준 승·패) */
  myWinsAgainst: number;
  myLossesAgainst: number;
  reviewCount: number;
  /** 태그별 받은 횟수 */
  reviewTagCounts: Partial<Record<ReviewTag, number>>;
};

/** 플레이어 프로필의 최근 경기 한 줄입니다. 점수는 그 플레이어 기준입니다. */
export type PlayerRecentMatch = {
  matchId: string;
  playedAt: string;
  matchType: MatchType;
  format: MatchFormat;
  /** 랭킹 매치는 승패, 일반·랠리 매치는 PARTICIPATION(완료) */
  outcome: PointOutcome;
  myGames: number[] | null;
  opponentGames: number[] | null;
  opponentNicknames: string[];
  participantCount: number;
};

/** 체험용 데이터 채우기 결과 */
export type DemoActivitySummary = {
  receivedProposals: number;
  sentProposals: number;
  thisWeekRankingMatch: boolean;
  resultInput: number;
  resultConfirm: number;
  resultCorrection: number;
  paymentPending: number;
  pendingApplications: number;
};
