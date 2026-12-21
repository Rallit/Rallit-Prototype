import { supabase } from "@/lib/supabase";
import {
  mockPlayerProfiles,
  mockPlayerRecentMatches,
  mockPlayerStats,
  mockProposalPlayers,
  mockRecentPartners,
} from "@/mocks/players";
import type { MatchFormat, MatchType } from "./matches.types";
import type { AgeGroup, Gender, Ntrp } from "./onboarding.types";
import type {
  DemoActivitySummary,
  PlayerProfile,
  PlayerPreferencesInput,
  PlayerProfileInput,
  PlayerRecentMatch,
  PlayerStats,
  ProposalPlayer,
  RecentPartner,
  ReviewTag,
  TimeSlot,
} from "./players.types";
import type { PointOutcome } from "./rankings.types";

// 화면은 이 파일의 함수만 부릅니다.
// 다른 사용자에게는 공개 프로필(player_profiles)만 보입니다. 이메일은 오지 않습니다.
// Supabase가 연결되지 않았으면 최소 목 데이터로 동작합니다.

const PLAYER_PROFILE_COLUMNS =
  "user_id, nickname, ntrp, tennis_started_on, onboarding_completed, activity_districts, preferred_time_slots, preferred_formats, accepts_proposals, profile_completed_at, gender, age_group, same_gender_only";

/** player_profiles 테이블의 한 행입니다. 컬럼 이름은 DB 그대로 snake_case입니다. */
type PlayerProfileRow = {
  user_id: string;
  nickname: string;
  ntrp: Ntrp | null;
  /** date 컬럼. 예: "2024-03-01" */
  tennis_started_on: string | null;
  onboarding_completed: boolean;
  activity_districts: string[];
  preferred_time_slots: TimeSlot[];
  preferred_formats: MatchFormat[];
  accepts_proposals: boolean;
  profile_completed_at: string | null;
  gender: Gender | null;
  age_group: AgeGroup | null;
  same_gender_only: boolean;
};

type ProposalPlayerRow = Pick<
  PlayerProfileRow,
  | "user_id"
  | "nickname"
  | "ntrp"
  | "tennis_started_on"
  | "activity_districts"
  | "preferred_time_slots"
  | "preferred_formats"
> & {
  month_rank: number | null;
  similar_level: boolean;
  same_area: boolean;
  time_match: boolean;
};

type RecentPartnerRow = Pick<
  PlayerProfileRow,
  "user_id" | "nickname" | "ntrp" | "tennis_started_on" | "accepts_proposals"
> & {
  month_rank: number | null;
  last_played_at: string;
};

type PlayerStatsRow = {
  user_id: string;
  month_rank: number | null;
  month_points: number;
  month_rank_change: number | null;
  month_wins: number;
  month_losses: number;
  month_matches: number;
  week_rank: number | null;
  week_points: number;
  last_month_rank: number | null;
  my_wins_against: number;
  my_losses_against: number;
  review_count: number;
  review_tag_counts: Partial<Record<ReviewTag, number>>;
};

type PlayerRecentMatchRow = {
  match_id: string;
  played_at: string;
  match_type: MatchType;
  format: MatchFormat;
  outcome: PointOutcome;
  my_games: number[] | null;
  opponent_games: number[] | null;
  opponent_nicknames: string[] | null;
  participant_count: number;
};

type DemoActivityRow = {
  received_proposals: number;
  sent_proposals: number;
  this_week_ranking_match: boolean;
  result_input: number;
  result_confirm: number;
  result_correction: number;
  payment_pending: number;
  pending_applications: number;
};

/** "2024-03-01" -> "2024-03" */
function toYearMonth(date: string | null) {
  return date ? date.slice(0, 7) : null;
}

function toPlayerProfile(row: PlayerProfileRow): PlayerProfile {
  return {
    userId: row.user_id,
    nickname: row.nickname,
    ntrp: row.ntrp,
    tennisStartedOn: toYearMonth(row.tennis_started_on),
    onboardingCompleted: row.onboarding_completed,
    activityDistricts: row.activity_districts,
    preferredTimeSlots: row.preferred_time_slots,
    preferredFormats: row.preferred_formats,
    acceptsProposals: row.accepts_proposals,
    profileCompleted: row.profile_completed_at !== null,
    gender: row.gender,
    ageGroup: row.age_group,
    sameGenderOnly: row.same_gender_only,
  };
}

let mockProfiles = [...mockPlayerProfiles];
let mockDemoCreated = false;

/**
 * 목 모드에서 체험용 데이터를 채웠는지. 채우기 전에는 받은 제안·보낸 제안·최근 함께 친 사람이
 * 비어 있어 소셜 첫 진입 화면을 볼 수 있습니다. (proposals.ts가 함께 씁니다)
 */
export function hasMockDemoActivity() {
  return mockDemoCreated;
}

/** 플레이어 공개 프로필. 로그인한 본인의 프로필도 이 함수로 읽습니다. */
export async function getPlayerProfile(
  userId: string,
): Promise<PlayerProfile | null> {
  if (!supabase) {
    return mockProfiles.find((player) => player.userId === userId) ?? null;
  }

  const { data, error } = await supabase
    .from("player_profiles")
    .select(PLAYER_PROFILE_COLUMNS)
    .eq("user_id", userId)
    .maybeSingle<PlayerProfileRow>();
  if (error) throw error;
  return data ? toPlayerProfile(data) : null;
}

/** 프로필 완성 화면의 [완료]. 처음 저장하면 소셜 첫 화면의 배너가 사라집니다. */
export async function savePlayerProfile(
  input: PlayerProfileInput,
  userId: string,
): Promise<PlayerProfile> {
  if (!supabase) {
    const current = mockProfiles.find((player) => player.userId === userId);
    if (!current) throw new Error("프로필을 찾지 못했어요.");
    const saved: PlayerProfile = {
      ...current,
      ...input,
      profileCompleted: true,
    };
    mockProfiles = mockProfiles.map((player) =>
      player.userId === userId ? saved : player,
    );
    return saved;
  }

  const { data, error } = await supabase
    .rpc("save_player_profile", {
      p_activity_districts: input.activityDistricts,
      p_preferred_time_slots: input.preferredTimeSlots,
      p_preferred_formats: input.preferredFormats,
      p_accepts_proposals: input.acceptsProposals,
    })
    .single<PlayerProfileRow>();
  if (error) throw error;
  return toPlayerProfile(data);
}

/**
 * 선호 조건 저장(온보딩 4단계, 프로필 수정). 활동 지역은 3개까지입니다.
 * 처음 저장하면 프로필 완성으로 표시됩니다.
 */
export async function savePlayerPreferences(
  input: PlayerPreferencesInput,
  userId: string,
): Promise<PlayerProfile> {
  if (!supabase) {
    const current = mockProfiles.find((player) => player.userId === userId);
    if (!current) throw new Error("프로필을 찾지 못했어요.");
    const saved: PlayerProfile = {
      ...current,
      activityDistricts: input.activityDistricts,
      preferredTimeSlots: input.preferredTimeSlots,
      preferredFormats: input.preferredFormats,
      sameGenderOnly: input.sameGenderOnly,
      acceptsProposals: input.acceptsProposals ?? current.acceptsProposals,
      profileCompleted: true,
    };
    mockProfiles = mockProfiles.map((player) =>
      player.userId === userId ? saved : player,
    );
    return saved;
  }

  const { data, error } = await supabase
    .rpc("save_player_preferences", {
      p_activity_districts: input.activityDistricts,
      p_preferred_time_slots: input.preferredTimeSlots,
      p_preferred_formats: input.preferredFormats,
      p_same_gender_only: input.sameGenderOnly,
      p_accepts_proposals: input.acceptsProposals ?? null,
    })
    .single<PlayerProfileRow>();
  if (error) throw error;
  return toPlayerProfile(data);
}

/**
 * 경기 제안을 받는 플레이어(나 제외)와 나와 맞는 이유. 맞는 이유가 많은 순입니다.
 * '나와 맞는 플레이어'는 similarLevel·sameArea·timeMatch 중 하나라도 true인 사람을 보여 줍니다.
 */
export async function listProposalPlayers(): Promise<ProposalPlayer[]> {
  if (!supabase) return mockProposalPlayers;

  const { data, error } = await supabase.rpc("list_proposal_players");
  if (error) throw error;
  return (data as ProposalPlayerRow[]).map((row) => ({
    userId: row.user_id,
    nickname: row.nickname,
    ntrp: row.ntrp,
    tennisStartedOn: toYearMonth(row.tennis_started_on),
    activityDistricts: row.activity_districts,
    preferredTimeSlots: row.preferred_time_slots,
    preferredFormats: row.preferred_formats,
    monthRank: row.month_rank,
    similarLevel: row.similar_level,
    sameArea: row.same_area,
    timeMatch: row.time_match,
  }));
}

/** 최근 함께 친 사람: 내 최근 경기 5개의 다른 참가자. 최근에 친 순입니다. */
export async function listRecentPartners(): Promise<RecentPartner[]> {
  if (!supabase) return mockDemoCreated ? mockRecentPartners() : [];

  const { data, error } = await supabase.rpc("list_recent_partners");
  if (error) throw error;
  return (data as RecentPartnerRow[]).map((row) => ({
    userId: row.user_id,
    nickname: row.nickname,
    ntrp: row.ntrp,
    tennisStartedOn: toYearMonth(row.tennis_started_on),
    acceptsProposals: row.accepts_proposals,
    monthRank: row.month_rank,
    lastPlayedAt: row.last_played_at,
  }));
}

/** 플레이어 프로필 화면의 순위·전적·후기 숫자 */
export async function getPlayerStats(
  userId: string,
): Promise<PlayerStats | null> {
  if (!supabase) return mockPlayerStats(userId);

  const { data, error } = await supabase
    .rpc("get_player_stats", { p_user_id: userId })
    .maybeSingle<PlayerStatsRow>();
  if (error) throw error;
  if (!data) return null;
  return {
    userId: data.user_id,
    monthRank: data.month_rank,
    monthPoints: data.month_points,
    monthRankChange: data.month_rank_change,
    monthWins: data.month_wins,
    monthLosses: data.month_losses,
    monthMatches: data.month_matches,
    weekRank: data.week_rank,
    weekPoints: data.week_points,
    lastMonthRank: data.last_month_rank,
    myWinsAgainst: data.my_wins_against,
    myLossesAgainst: data.my_losses_against,
    reviewCount: data.review_count,
    reviewTagCounts: data.review_tag_counts,
  };
}

/** 플레이어 프로필의 최근 경기 (기본 3개, 최대 20개) */
export async function getPlayerRecentMatches(
  userId: string,
  limit = 3,
): Promise<PlayerRecentMatch[]> {
  if (!supabase) return mockPlayerRecentMatches().slice(0, limit);

  const { data, error } = await supabase.rpc("get_player_recent_matches", {
    p_user_id: userId,
    p_limit: limit,
  });
  if (error) throw error;
  return (data as PlayerRecentMatchRow[]).map((row) => ({
    matchId: row.match_id,
    playedAt: row.played_at,
    matchType: row.match_type,
    format: row.format,
    outcome: row.outcome,
    myGames: row.my_games,
    opponentGames: row.opponent_games,
    opponentNicknames: row.opponent_nicknames ?? [],
    participantCount: row.participant_count,
  }));
}

/** 체험용 데이터를 이미 만들었는지. true면 '체험용 데이터 채우기' 버튼을 숨깁니다. */
export async function hasDemoActivity(userId: string): Promise<boolean> {
  if (!supabase) return mockDemoCreated;

  const { data, error } = await supabase
    .from("demo_activity_runs")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data !== null;
}

/**
 * 체험용 데이터 채우기: 로그인한 본인에게 받은 제안, 보낸 제안, 끝난 경기, 결과 입력·확인·수정 요청,
 * 입금 대기, 수락 대기, 랭킹 기록을 만듭니다. 한 사람에게 한 번만 만들 수 있습니다.
 */
export async function createMyDemoActivity(): Promise<DemoActivitySummary> {
  if (!supabase) {
    mockDemoCreated = true;
    return {
      receivedProposals: 1,
      sentProposals: 3,
      thisWeekRankingMatch: true,
      resultInput: 1,
      resultConfirm: 1,
      resultCorrection: 1,
      paymentPending: 1,
      pendingApplications: 2,
    };
  }

  const { data, error } = await supabase.rpc("create_my_demo_activity");
  if (error) throw error;
  const row = data as DemoActivityRow;
  return {
    receivedProposals: row.received_proposals,
    sentProposals: row.sent_proposals,
    thisWeekRankingMatch: row.this_week_ranking_match,
    resultInput: row.result_input,
    resultConfirm: row.result_confirm,
    resultCorrection: row.result_correction,
    paymentPending: row.payment_pending,
    pendingApplications: row.pending_applications,
  };
}
