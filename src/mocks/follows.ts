import type { FollowCandidate, FollowedPlayer } from "@/apis/follows.types";
import { mockPlayerRanking } from "./rankings";

// 관심 플레이어: Supabase가 없을 때 랭킹 화면의 관심 플레이어 줄이 한 번 그려질 정도의 목 데이터입니다.
// 추가·해제는 이 탭을 새로 고치기 전까지만 남습니다.

const followedIds = new Map<string, string>([
  ["mock-player-5", "2026-11-20T00:00:00.000Z"],
  ["mock-player-2", "2026-11-21T00:00:00.000Z"],
]);

const winStreaks: Record<string, number> = {
  "mock-player-5": 4,
  "mock-player-2": 1,
};

function monthRows() {
  return mockPlayerRanking("MONTH", 0).filter((row) => !row.isMe);
}

export function mockFollowedPlayers(): FollowedPlayer[] {
  return monthRows()
    .filter((row) => followedIds.has(row.userId))
    .map((row) => ({
      userId: row.userId,
      nickname: row.nickname,
      ntrp: row.ntrp,
      tennisStartedOn: row.tennisStartedOn,
      points: row.points,
      wins: row.wins,
      losses: row.losses,
      matches: row.matches,
      pointsRank: row.pointsRank,
      rankChange: row.rankChange,
      winStreak: winStreaks[row.userId] ?? 0,
      followedAt: followedIds.get(row.userId) ?? "",
    }));
}

export function mockFollowedIds() {
  return [...followedIds.keys()];
}

export function mockFollow(userId: string) {
  if (!followedIds.has(userId)) {
    followedIds.set(userId, new Date().toISOString());
  }
}

export function mockUnfollow(userId: string) {
  followedIds.delete(userId);
}

export function mockFollowCandidates(query: string): FollowCandidate[] {
  return monthRows()
    .filter((row) => row.nickname.includes(query))
    .map((row) => ({
      userId: row.userId,
      nickname: row.nickname,
      ntrp: row.ntrp,
      tennisStartedOn: row.tennisStartedOn,
    }));
}
