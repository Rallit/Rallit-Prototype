import type {
  CancelReason,
  MatchCard,
  MatchFormat,
} from "@/apis/matches.types";
import type { SocialProvider } from "@/apis/auth.types";
import type { MatchResultDetail } from "@/apis/matchResults.types";
import type { MatchHistoryItem, MyMatchPoints } from "@/apis/my.types";
import type { AgeGroup, Gender, Ntrp } from "@/apis/onboarding.types";
import type { TimeSlot } from "@/apis/players.types";
import {
  formatCareer,
  formatNtrpRange,
  formatWon,
  matchFormatLabels,
  previousMonthLabel,
  seoulDate,
  timeSlotLabels,
} from "@/features/player/format";
import { matchStateLabels } from "@/features/match/status";

// 마이 탭 화면에 보여 줄 글자를 만드는 함수입니다.
// 날짜는 사용자의 기기 시간대와 상관없이 서울 날짜로 보여 줍니다.

export const genderLabels: Record<Gender, string> = {
  MALE: "남성",
  FEMALE: "여성",
};

export const ageGroupLabels: Record<AgeGroup, string> = {
  TEENS: "10대",
  TWENTIES: "20대",
  THIRTIES: "30대",
  FORTIES: "40대",
  FIFTIES: "50대",
  SIXTIES_OR_OLDER: "60대 이상",
};

export const genderOptions = (Object.keys(genderLabels) as Gender[]).map(
  (value) => ({ value, label: genderLabels[value] }),
);

export const ageGroupOptions = (Object.keys(ageGroupLabels) as AgeGroup[]).map(
  (value) => ({ value, label: ageGroupLabels[value] }),
);

export const ntrpOptions: Ntrp[] = [
  "1.0",
  "1.5",
  "2.0",
  "2.5",
  "3.0",
  "3.5",
  "4.0+",
];

export const cancelReasonLabels: Record<CancelReason, string> = {
  WEATHER: "날씨",
  COURT_CHANGED: "코트 사정",
  NOT_ENOUGH_PLAYERS: "인원 미달",
  PERSONAL: "개인 사정",
  OTHER: "기타",
};

/** "여성, 20대". 둘 다 없으면 null */
export function formatGenderAge(
  gender: Gender | null,
  ageGroup: AgeGroup | null,
) {
  const parts = [
    gender ? genderLabels[gender] : null,
    ageGroup ? ageGroupLabels[ageGroup] : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : null;
}

/** 받침이 있으면 "이", 없으면 "가" (마지막 글자가 한글이 아니면 "이") */
function subjectParticle(word: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return "이";
  return code % 28 === 0 ? "가" : "이";
}

/** 고른 값을 선택지 순서대로 정렬합니다. DB 배열은 저장할 때 순서가 섞입니다. */
function inOrder<T>(values: readonly T[], order: readonly T[]) {
  return [...values].sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

const timeSlotOrder = Object.keys(timeSlotLabels) as TimeSlot[];
const matchFormatOrder = Object.keys(matchFormatLabels) as MatchFormat[];

/** "평일 오후 · 주말 오전이 편해요". 고른 것이 없으면 null */
export function preferredTimeSentence(slots: TimeSlot[]) {
  if (slots.length === 0) return null;
  const text = inOrder(slots, timeSlotOrder)
    .map((slot) => timeSlotLabels[slot])
    .join(" · ");
  return `${text}${subjectParticle(text)} 편해요`;
}

/** "마포구 · 서대문구에서 활동해요". 고른 것이 없으면 null */
export function activityDistrictSentence(districts: string[]) {
  if (districts.length === 0) return null;
  const sorted = [...districts].sort((a, b) => a.localeCompare(b, "ko"));
  return `${sorted.join(" · ")}에서 활동해요`;
}

/** "복식 · 랠리 즐겨요". 고른 것이 없으면 null */
export function preferredFormatSentence(formats: MatchFormat[]) {
  if (formats.length === 0) return null;
  return `${inOrder(formats, matchFormatOrder)
    .map((format) => matchFormatLabels[format])
    .join(" · ")} 즐겨요`;
}

/** 서울 날짜 기준으로 며칠 전인지. "오늘", "어제", "8일 전" */
export function formatDaysAgo(iso: string, now = new Date()) {
  const target = seoulDate(new Date(iso));
  const today = seoulDate(now);
  const days = Math.round(
    (Date.UTC(today.year, today.month - 1, today.day) -
      Date.UTC(target.year, target.month - 1, target.day)) /
      86_400_000,
  );
  if (days <= 0) return "오늘";
  if (days === 1) return "어제";
  return `${days}일 전`;
}

/** "2026.10.25(토)" */
export function formatHistoryDate(iso: string) {
  const { year, month, day, weekday } = seoulDate(new Date(iso));
  return `${year}.${String(month).padStart(2, "0")}.${String(day).padStart(2, "0")}(${weekday})`;
}

/** 승률(%). 승패 기록이 없으면 null */
export function winRate(wins: number, losses: number) {
  const total = wins + losses;
  return total > 0 ? Math.round((wins / total) * 100) : null;
}

/** 진행 중인 매치 배지 글자: "모집중 2/4", "매치 확정 4/4", "모집 마감" */
export function openMatchBadgeLabel(match: MatchCard) {
  if (match.matchState === "CLOSED") return matchStateLabels.CLOSED;
  return `${matchStateLabels[match.matchState]} ${match.activeCount}/${match.capacity}`;
}

/** 지난 매치 목록 카드의 배지 글자: 완료, 취소, 모집중 2/4 */
export function historyBadgeLabel(match: MatchHistoryItem) {
  if (match.historyState === "FINISHED") return "완료";
  if (match.historyState === "CANCELED") return "취소";
  return openMatchBadgeLabel(match);
}

/** 매치 카드의 조건 줄: ["혼합복식", "NTRP 2.0 이상"] */
export function matchCardDetails(match: MatchCard) {
  return [
    matchFormatLabels[match.format],
    formatNtrpRange(match.ntrpMin, match.ntrpMax),
  ];
}

/** 매치 카드 사진 위 1인 코트비 칩. 0원이면 숨깁니다. */
export function matchCardPrice(match: MatchCard) {
  return match.feePerPerson > 0 ? formatWon(match.feePerPerson) : undefined;
}

/** 마이 메인 '지난 매치' 줄의 상태: 완료, 취소 */
export function pastMatchStatusLabel(match: MatchHistoryItem) {
  return match.historyState === "CANCELED" ? "취소" : "완료";
}

/** 마이 메인 '호스팅한 매치' 줄의 상태: 진행중, 취소됨, 완료 */
export function hostedMatchStatusLabel(match: MatchHistoryItem) {
  if (match.historyState === "CANCELED") return "취소됨";
  if (match.historyState === "FINISHED") return "완료";
  return "진행중";
}

/**
 * 지난 매치 상세의 내 결과 글자: 승리, 무승부, 패배, 기권승, 기권패, 노쇼, 참여 완료.
 * 결과 모델이 바뀌어 새 값이 와도 화면이 깨지지 않게 모르는 값은 '참여 완료'로 둡니다.
 */
const pointOutcomeLabels: Record<string, string> = {
  WIN: "승리",
  DRAW: "무승부",
  LOSS: "패배",
  RETIRE_WIN: "기권승",
  RETIRE_LOSS: "기권패",
  NO_SHOW: "노쇼",
  PARTICIPATION: "참여 완료",
};

export function pointOutcomeLabel(points: MyMatchPoints) {
  return pointOutcomeLabels[points.outcome] ?? "참여 완료";
}

/** 이긴 결과인지 (결과 글자를 강조색으로 보여 줍니다) */
export function isWinningOutcome(points: MyMatchPoints) {
  return points.outcome === "WIN" || points.outcome === "RETIRE_WIN";
}

const resultStatusLabels: Record<string, string> = {
  PENDING_CONFIRMATION: "확인 대기",
  CONFIRMED: "확정",
  DISPUTED: "수정 요청 중",
  ADMIN_REVIEW: "운영진 확인 중",
  VOIDED: "무효",
};

/** 경기 결과 상태 글자. 모르는 값이면 null */
export function resultStatusLabel(status: string) {
  return resultStatusLabels[status] ?? null;
}

/** 내 팀 점수를 앞에 둔 스코어. 예: "6:4", "6:4, 3:6" */
export function myScoreLine(result: MatchResultDetail) {
  const mine = result.myTeam === "B" ? result.teamBGames : result.teamAGames;
  const theirs = result.myTeam === "B" ? result.teamAGames : result.teamBGames;
  return mine
    .map((games, index) => `${games}:${theirs[index] ?? 0}`)
    .join(", ");
}

/** "+4P", "-3P", "0P" */
export function formatPoints(points: number) {
  return `${points > 0 ? "+" : ""}${points}P`;
}

/** "3년, NTRP 2.0". 구력이 없으면 NTRP만 */
export function careerNtrpLabel(
  tennisStartedOn: string | null,
  ntrp: string | null,
) {
  const ntrpLabel = `NTRP ${ntrp ?? "-"}`;
  return tennisStartedOn
    ? `${formatCareer(tennisStartedOn)}, ${ntrpLabel}`
    : ntrpLabel;
}

/** 지난달 순위 배지. 예: 11월에 보면 "10월 3위". 순위가 없으면 null */
export function lastMonthRankBadge(lastMonthRank: number | null) {
  return lastMonthRank === null
    ? null
    : `${previousMonthLabel()} ${lastMonthRank}위`;
}

/** "최근 매치: 8일 전". 끝난 매치가 없으면 "최근 매치: 아직 없어요" */
export function lastMatchLabel(lastMatchAt: string | null) {
  return `최근 매치: ${lastMatchAt ? formatDaysAgo(lastMatchAt) : "아직 없어요"}`;
}

/** 프로필 카드의 선호 조건 세 줄. 고르지 않은 항목은 안내 문구로 채웁니다. */
export function preferenceSentences(player: {
  preferredTimeSlots: TimeSlot[];
  activityDistricts: string[];
  preferredFormats: MatchFormat[];
}) {
  return {
    timeSentence:
      preferredTimeSentence(player.preferredTimeSlots) ??
      "선호 시간대를 아직 정하지 않았어요",
    districtSentence:
      activityDistrictSentence(player.activityDistricts) ??
      "활동 지역을 아직 정하지 않았어요",
    formatSentence:
      preferredFormatSentence(player.preferredFormats) ??
      "즐기는 경기 방식을 아직 정하지 않았어요",
  };
}

/** "2026.12.01" (가입일) */
export function formatDotDate(iso: string) {
  const { year, month, day } = seoulDate(new Date(iso));
  return `${year}.${String(month).padStart(2, "0")}.${String(day).padStart(2, "0")}`;
}

export const socialProviderLabels: Record<SocialProvider, string> = {
  kakao: "카카오",
  google: "구글",
};
