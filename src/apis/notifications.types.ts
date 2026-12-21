// 앱 안 알림(HOME-05) 타입입니다. 알림은 DB 트리거가 만들고, 화면은 읽고 읽음 처리만 합니다.

/** 알림 목록의 필터 칩: 참가 매치, 내가 연 매치, 추천 매치 */
export type NotificationCategory =
  "PARTICIPATION" | "HOSTING" | "RECOMMENDATION";

/**
 * 알림 종류. 지금 만드는 것은 아래 일곱 가지이고, 다른 트랙이 종류를 더할 수 있어 문자열도 받습니다.
 * - APPLICATION_RECEIVED: 내 매치에 신청이 들어옴(호스트)
 * - APPLICATION_ACCEPTED: 호스트가 내 신청을 수락함
 * - MATCH_CONFIRMED: 정원이 차서 매치가 확정됨
 * - PROPOSAL_RECEIVED: 경기 제안을 받음
 * - MATCH_CANCELED: 참가한 매치가 취소됨
 * - MATCH_RECOMMENDED: 내 선호와 맞는 매치가 열림
 * - MATCH_REMINDER: 경기 전날 알림
 */
export type NotificationType =
  | "APPLICATION_RECEIVED"
  | "APPLICATION_ACCEPTED"
  | "MATCH_CONFIRMED"
  | "PROPOSAL_RECEIVED"
  | "MATCH_CANCELED"
  | "MATCH_RECOMMENDED"
  | "MATCH_REMINDER"
  | (string & {});

export type AppNotification = {
  id: string;
  category: NotificationCategory;
  type: NotificationType;
  title: string;
  body: string;
  /** 사진을 보여 줄 사람(신청자, 호스트, 제안한 사람). 시스템 알림은 null */
  actorId: string | null;
  matchId: string | null;
  proposalId: string | null;
  readAt: string | null;
  createdAt: string;
};
