// 관심 플레이어(팔로우) 타입입니다. DB와의 변환은 follows.ts에서 합니다.

/** 내 관심 플레이어 한 명과 이번 달(서울 기준) 랭킹 기록 */
export type FollowedPlayer = {
  userId: string;
  nickname: string;
  ntrp: string | null;
  /** 테니스 시작 연월. 예: "2024-03" */
  tennisStartedOn: string | null;
  points: number;
  wins: number;
  losses: number;
  matches: number;
  /** 이번 달 포인트순 순위. 이번 달 경기가 없으면 null */
  pointsRank: number | null;
  /** 지난달 같은 시점 대비 순위 변동. 양수면 올라감, 비교할 순위가 없으면 null */
  rankChange: number | null;
  /** 최근 경기부터 센 연승 수(참여 기록 제외) */
  winStreak: number;
  followedAt: string;
};

/** 관심 플레이어로 고를 수 있는 사람(온보딩을 마친 공개 프로필) */
export type FollowCandidate = {
  userId: string;
  nickname: string;
  ntrp: string | null;
  tennisStartedOn: string | null;
};
