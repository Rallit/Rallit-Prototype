import type { MatchCard } from "@/apis/matches.types";
import type { PlayerProfile, ProposalPlayer } from "@/apis/players.types";
import type { PlayerRankingRow } from "@/apis/rankings.types";
import { seoulDateKey } from "@/features/player/format";
import { ineligibleReason } from "@/features/match-detail/eligibility";

// 랭킹 매치 상대 찾기: 열린 랭킹 매치와 랭킹 매치 제안을 받는 플레이어를 거르고 줄 세웁니다.

export type FindFilters = {
  /** 내 NTRP ±0.5 */
  ntrp: boolean;
  /** 내 활동 지역 */
  area: boolean;
  /** 이번 주(서울 시간 월~일)만. 끄면 앞으로 2주 */
  thisWeek: boolean;
};

export const NTRP_RANGE = 0.5;

export function ntrpRangeLabel(myNtrp: number) {
  const min = Math.max(myNtrp - NTRP_RANGE, 1);
  const max = myNtrp + NTRP_RANGE;
  return `NTRP ${min.toFixed(1)}~${max.toFixed(1)}`;
}

function overlapsNtrp(match: MatchCard, myNtrp: number) {
  const low = myNtrp - NTRP_RANGE;
  const high = myNtrp + NTRP_RANGE;
  return (match.ntrpMin ?? 0) <= high && (match.ntrpMax ?? 99) >= low;
}

/** 이번 주 일요일(서울)의 날짜 문자열. 이 날까지가 이번 주입니다. */
function endOfWeekKey(now: Date) {
  const day = new Date(now);
  for (let index = 0; index < 7; index += 1) {
    const key = seoulDateKey(day);
    const weekday = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Seoul",
      weekday: "short",
    }).format(day);
    if (weekday === "Sun") return key;
    day.setTime(day.getTime() + 24 * 60 * 60 * 1000);
  }
  return seoulDateKey(day);
}

/** 내가 호스트가 아니고 아직 참가하지 않았으며 자리가 남은 열린 랭킹 매치 */
export function filterOpenMatches(
  matches: MatchCard[],
  options: {
    me: PlayerProfile;
    joinedMatchIds: Set<string>;
    filters: FindFilters;
    now?: Date;
  },
) {
  const { me, joinedMatchIds, filters, now = new Date() } = options;
  const myNtrp = ntrpValue(me.ntrp);
  const weekEnd = endOfWeekKey(now);
  return matches.filter(
    (match) =>
      match.hostId !== me.userId &&
      !joinedMatchIds.has(match.id) &&
      match.activeCount < match.capacity &&
      // 신청할 수 없는 매치(마감 지남, 성별·나이대·NTRP 조건)는 보여 주지 않습니다.
      new Date(match.recruitClosesAt).getTime() > now.getTime() &&
      ineligibleReason(match, me) === null &&
      (!filters.ntrp || overlapsNtrp(match, myNtrp)) &&
      (!filters.area ||
        me.activityDistricts.length === 0 ||
        me.activityDistricts.includes(match.courtDistrict)) &&
      (!filters.thisWeek || seoulDateKey(new Date(match.startsAt)) <= weekEnd),
  );
}

export function ntrpValue(ntrp: string | null) {
  return ntrp ? Number(ntrp.replace("+", "")) : 3;
}

/**
 * 랭킹 매치 제안을 받는 플레이어. 내 순위가 있으면 순위가 가까운 순(순위 없는 사람은 뒤),
 * 없으면 NTRP가 가까운 순으로 줄 세웁니다.
 */
export function rankRecommendedPlayers(
  players: ProposalPlayer[],
  options: {
    me: PlayerProfile;
    ranking: PlayerRankingRow[];
    filters: FindFilters;
    limit: number;
  },
) {
  const { me, ranking, filters, limit } = options;
  const myNtrp = ntrpValue(me.ntrp);
  const ranks = new Map(ranking.map((row) => [row.userId, row.pointsRank]));
  const myRank = ranks.get(me.userId) ?? null;

  return players
    .filter(
      (player) =>
        (!filters.ntrp ||
          Math.abs(ntrpValue(player.ntrp) - myNtrp) <= NTRP_RANGE) &&
        (!filters.area ||
          me.activityDistricts.length === 0 ||
          player.activityDistricts.some((district) =>
            me.activityDistricts.includes(district),
          )),
    )
    .map((player) => ({ player, rank: ranks.get(player.userId) ?? null }))
    .sort((a, b) => {
      if (myRank !== null) {
        const distanceA =
          a.rank === null ? Infinity : Math.abs(a.rank - myRank);
        const distanceB =
          b.rank === null ? Infinity : Math.abs(b.rank - myRank);
        if (distanceA !== distanceB) return distanceA - distanceB;
      }
      return (
        Math.abs(ntrpValue(a.player.ntrp) - myNtrp) -
          Math.abs(ntrpValue(b.player.ntrp) - myNtrp) ||
        (a.rank ?? Infinity) - (b.rank ?? Infinity)
      );
    })
    .slice(0, limit);
}
