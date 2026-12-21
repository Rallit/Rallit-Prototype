import type { MatchFormat } from "@/apis/matches.types";
import type { ProposalPlayer, TimeSlot } from "@/apis/players.types";

// 매치 열기 완료 화면(HOME-04-03)의 추천 게스트입니다.
// 경기 제안을 받는 플레이어 가운데(모집 조건에 맞는 사람만, 화면에서 거릅니다), 코트가 있는 구에서 활동하거나 매치 시간대를 선호하는 사람을 먼저 보여 줍니다.

const SEOUL_OFFSET_MS = 9 * 3_600_000;

export type GuestMatch = {
  courtDistrict: string;
  startsAt: string;
  format: MatchFormat;
};

export type RecommendedGuest = {
  player: ProposalPlayer;
  /** 카드 배지: 같은 활동 지역이면 구 이름, 아니면 "오전 선호" 같은 선호 시간대 */
  badge: string | null;
};

/** 매치 시작 시각의 시간대(평일·주말, 오전·오후). 정오부터 오후입니다. */
export function matchTimeSlot(startsAt: string): TimeSlot {
  const seoul = new Date(Date.parse(startsAt) + SEOUL_OFFSET_MS);
  const weekday = seoul.getUTCDay();
  const weekend = weekday === 0 || weekday === 6;
  const morning = seoul.getUTCHours() < 12;
  if (weekend) return morning ? "WEEKEND_MORNING" : "WEEKEND_AFTERNOON";
  return morning ? "WEEKDAY_MORNING" : "WEEKDAY_AFTERNOON";
}

function slotPreference(slot: TimeSlot) {
  return slot.endsWith("MORNING") ? "오전 선호" : "오후 선호";
}

/** 추천 게스트를 점수순으로 limit명 고릅니다. */
export function recommendGuests(
  players: ProposalPlayer[],
  match: GuestMatch,
  limit = 4,
): RecommendedGuest[] {
  const slot = matchTimeSlot(match.startsAt);
  return players
    .map((player) => {
      const sameDistrict = player.activityDistricts.includes(
        match.courtDistrict,
      );
      const sameSlot = player.preferredTimeSlots.includes(slot);
      const sameFormat = player.preferredFormats.includes(match.format);
      const score =
        (sameDistrict ? 3 : 0) +
        (sameSlot ? 2 : 0) +
        (player.similarLevel ? 1 : 0) +
        (sameFormat ? 1 : 0);
      let badge: string | null = null;
      if (sameDistrict) badge = match.courtDistrict;
      else if (sameSlot) badge = slotPreference(slot);
      else if (player.activityDistricts.length > 0) {
        badge = player.activityDistricts[0];
      } else if (player.preferredTimeSlots.length > 0) {
        badge = slotPreference(player.preferredTimeSlots[0]);
      }
      return { player, badge, score };
    })
    .sort(
      (left, right) =>
        right.score - left.score ||
        (left.player.monthRank ?? Number.MAX_SAFE_INTEGER) -
          (right.player.monthRank ?? Number.MAX_SAFE_INTEGER) ||
        left.player.nickname.localeCompare(right.player.nickname),
    )
    .slice(0, limit)
    .map(({ player, badge }) => ({ player, badge }));
}
