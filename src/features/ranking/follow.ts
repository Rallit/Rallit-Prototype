import type { FollowedPlayer } from "@/apis/follows.types";
import { rankDelta } from "./period";

// 관심 플레이어 썸네일 아래 한 줄(PLY-05-01 4182:40980): "4연승", "▲1", "15위", "▼1".

export type FollowStatus = {
  label: string;
  /** 화면 읽기 프로그램이 읽을 말. "-"나 화살표 대신 뜻을 읽습니다 */
  description: string;
  tone: "accent" | "tertiary" | "subtle";
};

/**
 * 2연승 이상이면 연승, 아니면 이번 달 순위 변동, 변동이 없으면 이번 달 순위를 보여 줍니다.
 * 이번 달 경기가 없으면 "-"입니다.
 */
export function followStatus(player: FollowedPlayer): FollowStatus {
  if (player.winStreak >= 2) {
    const label = `${player.winStreak}연승`;
    return { label, description: label, tone: "subtle" };
  }
  const delta = rankDelta(player.rankChange);
  if (player.pointsRank !== null && delta.direction !== "none") {
    const steps = Math.abs(player.rankChange ?? 0);
    return {
      label: delta.label,
      description: `순위 ${steps}계단 ${delta.direction === "up" ? "올라감" : "내려감"}`,
      tone: delta.direction === "up" ? "accent" : "tertiary",
    };
  }
  if (player.pointsRank !== null) {
    const label = `${player.pointsRank}위`;
    return { label, description: `이번 달 ${label}`, tone: "subtle" };
  }
  return { label: "-", description: "이번 달 경기 없음", tone: "subtle" };
}
