import type { ProposalPlayer, TimeSlot } from "@/apis/players.types";
import { timeSlotLabels } from "@/features/player/format";

// 플레이어 찾기(PLY-02-01)의 추천 플레이어 필터와 카드 배지입니다.

export type PlayerFilter = "SKILL" | "AREA" | "CONDITION";

export const playerFilterOptions: {
  value: PlayerFilter;
  label: string;
  description: string;
}[] = [
  {
    value: "SKILL",
    label: "실력",
    description: "NTRP 차이가 0.5 이하인 플레이어",
  },
  {
    value: "AREA",
    label: "같은 동네",
    description: "활동 지역이 하나 이상 겹치는 플레이어",
  },
  {
    value: "CONDITION",
    label: "조건",
    description: "선호 시간대가 하나 이상 겹치는 플레이어",
  },
];

function matchesFilter(player: ProposalPlayer, filter: PlayerFilter) {
  if (filter === "SKILL") return player.similarLevel;
  if (filter === "AREA") return player.sameArea;
  return player.timeMatch;
}

/** 고른 필터를 모두 만족하는 플레이어. 아무것도 고르지 않으면 전체입니다. */
export function filterPlayers(
  players: ProposalPlayer[],
  filters: readonly PlayerFilter[],
) {
  return players.filter((player) =>
    filters.every((filter) => matchesFilter(player, filter)),
  );
}

/** 필터를 넣거나 뺍니다. */
export function toggleFilter(
  filters: readonly PlayerFilter[],
  filter: PlayerFilter,
): PlayerFilter[] {
  return filters.includes(filter)
    ? filters.filter((item) => item !== filter)
    : [...filters, filter];
}

/** "주말 오전" -> "주말 오전 선호" */
function slotBadge(slot: TimeSlot) {
  return `${timeSlotLabels[slot]} 선호`;
}

/**
 * 추천 플레이어 카드의 배지 하나. 나와 겹치는 활동 지역(예: "서초구"),
 * 겹치는 선호 시간대(예: "주말 오전 선호") 순으로, 겹치는 게 없으면 그 플레이어의 첫 값을 보여 줍니다.
 */
export function recommendBadge(
  player: ProposalPlayer,
  me: { activityDistricts: string[]; preferredTimeSlots: TimeSlot[] } | null,
) {
  const district = player.activityDistricts.find((item) =>
    me?.activityDistricts.includes(item),
  );
  if (district) return district;
  const slot = player.preferredTimeSlots.find((item) =>
    me?.preferredTimeSlots.includes(item),
  );
  if (slot) return slotBadge(slot);
  if (player.activityDistricts[0]) return player.activityDistricts[0];
  if (player.preferredTimeSlots[0]) {
    return slotBadge(player.preferredTimeSlots[0]);
  }
  return undefined;
}
