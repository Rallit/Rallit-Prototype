import { supabase } from "@/lib/supabase";
import {
  mockFollow,
  mockFollowCandidates,
  mockFollowedIds,
  mockFollowedPlayers,
  mockUnfollow,
} from "@/mocks/follows";
import type { FollowCandidate, FollowedPlayer } from "./follows.types";

// 화면은 이 파일의 함수만 부릅니다.
// 관심 플레이어(player_follows): 로그인한 본인이 고른 사람만 보고, 추가하고, 해제합니다.
// 순위와 연승은 랭킹 포인트 기록으로 DB가 계산합니다(list_followed_players).
// Supabase가 연결되지 않았으면 최소 목 데이터로 동작합니다.

/** list_followed_players 함수가 돌려주는 한 행입니다. */
type FollowedPlayerDbRow = {
  user_id: string;
  nickname: string;
  ntrp: string | null;
  tennis_started_on: string | null;
  points: number;
  wins: number;
  losses: number;
  matches: number;
  points_rank: number | null;
  rank_change: number | null;
  win_streak: number;
  followed_at: string;
};

/** player_profiles에서 후보로 읽는 컬럼입니다. */
type FollowCandidateDbRow = {
  user_id: string;
  nickname: string;
  ntrp: string | null;
  tennis_started_on: string | null;
};

const CANDIDATE_LIMIT = 50;

function toMonth(date: string | null) {
  return date ? date.slice(0, 7) : null;
}

/** 내 관심 플레이어. 이번 달 순위가 높은 사람부터, 순위가 없으면 닉네임 순입니다. */
export async function listFollowedPlayers(): Promise<FollowedPlayer[]> {
  if (!supabase) return mockFollowedPlayers();

  const { data, error } = await supabase.rpc("list_followed_players");
  if (error) throw error;
  return (data as FollowedPlayerDbRow[]).map((row) => ({
    userId: row.user_id,
    nickname: row.nickname,
    ntrp: row.ntrp,
    tennisStartedOn: toMonth(row.tennis_started_on),
    points: row.points,
    wins: row.wins,
    losses: row.losses,
    matches: row.matches,
    pointsRank: row.points_rank,
    rankChange: row.rank_change,
    winStreak: row.win_streak,
    followedAt: row.followed_at,
  }));
}

/** 내가 관심 플레이어로 고른 사람들의 id */
export async function listFollowedIds(): Promise<string[]> {
  if (!supabase) return mockFollowedIds();

  const { data, error } = await supabase
    .from("player_follows")
    .select("followee_id");
  if (error) throw error;
  return (data as { followee_id: string }[]).map((row) => row.followee_id);
}

/** 이 플레이어를 관심 플레이어로 골랐는지. 공개 프로필의 하트 버튼이 씁니다. */
export async function isFollowing(userId: string): Promise<boolean> {
  if (!supabase) return mockFollowedIds().includes(userId);

  const { data, error } = await supabase
    .from("player_follows")
    .select("followee_id")
    .eq("followee_id", userId)
    .maybeSingle<{ followee_id: string }>();
  if (error) throw error;
  return data !== null;
}

/** 관심 플레이어로 추가합니다. 이미 추가했으면 그대로 둡니다. */
export async function followPlayer(userId: string): Promise<void> {
  if (!supabase) {
    mockFollow(userId);
    return;
  }

  // follower_id는 DB가 로그인한 본인 id로 채웁니다.
  const { error } = await supabase
    .from("player_follows")
    .upsert(
      { followee_id: userId },
      { onConflict: "follower_id,followee_id", ignoreDuplicates: true },
    );
  if (error) throw error;
}

/** 관심 플레이어에서 뺍니다. */
export async function unfollowPlayer(userId: string): Promise<void> {
  if (!supabase) {
    mockUnfollow(userId);
    return;
  }

  // RLS가 본인 행만 지우게 합니다.
  const { error } = await supabase
    .from("player_follows")
    .delete()
    .eq("followee_id", userId);
  if (error) throw error;
}

/**
 * 관심 플레이어로 고를 수 있는 사람. 온보딩을 마친 공개 프로필을 닉네임으로 찾고, 본인은 뺍니다.
 * query가 비어 있으면 닉네임 순으로 앞쪽 사람들을 돌려줍니다.
 */
export async function searchFollowCandidates(
  query: string,
  myUserId: string,
): Promise<FollowCandidate[]> {
  const keyword = query.trim();
  if (!supabase) return mockFollowCandidates(keyword);

  let request = supabase
    .from("player_profiles")
    .select("user_id, nickname, ntrp, tennis_started_on")
    .eq("onboarding_completed", true)
    .neq("user_id", myUserId);
  // PostgREST는 *를 %처럼 읽으므로 빼고, %, _, 역슬래시는 글자 그대로 찾게 이스케이프합니다.
  const pattern = keyword.replace(/\*/g, "").replace(/[\\%_]/g, "\\$&");
  if (pattern) {
    request = request.ilike("nickname", `%${pattern}%`);
  }
  const { data, error } = await request
    .order("nickname")
    .limit(CANDIDATE_LIMIT);
  if (error) throw error;
  return (data as FollowCandidateDbRow[]).map((row) => ({
    userId: row.user_id,
    nickname: row.nickname,
    ntrp: row.ntrp,
    tennisStartedOn: toMonth(row.tennis_started_on),
  }));
}
