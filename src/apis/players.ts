import { supabase } from "@/lib/supabase";
import {
  mockPlayerProfiles,
  mockPlayerStats,
  mockProposalPlayers,
  mockRecentPartners,
} from "@/mocks/players";
import type { MatchFormat } from "./matches.types";
import type { AgeGroup, Gender, Ntrp } from "./onboarding.types";
import type {
  PlayerProfile,
  PlayerPreferencesInput,
  PlayerStats,
  ProposalGuest,
  ProposalPlayer,
  RecentPartner,
  ReviewTag,
  TimeSlot,
} from "./players.types";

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
 * 추천할 플레이어(나 제외)와 나와 맞는 이유. 최근 가입순입니다.
 * 제안 받기를 켜고 선호 시간대와 선호 방식을 하나 이상 고른 사람만 옵니다.
 * 플레이어 찾기(PLY-02-01)의 추천 플레이어가 씁니다.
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

/** 추천 게스트 후보: 경기 제안을 받는 플레이어와 그 성별·연령대(공개 프로필) */
export async function listProposalGuests(): Promise<ProposalGuest[]> {
  const players = await listProposalPlayers();
  if (!supabase) {
    return players.map((player) => {
      const profile = mockProfiles.find(
        (item) => item.userId === player.userId,
      );
      return {
        ...player,
        gender: profile?.gender ?? null,
        ageGroup: profile?.ageGroup ?? null,
      };
    });
  }
  if (players.length === 0) return [];

  const { data, error } = await supabase
    .from("player_profiles")
    .select("user_id, gender, age_group")
    .in(
      "user_id",
      players.map((player) => player.userId),
    );
  if (error) throw error;
  const rows = (data ?? []) as Pick<
    PlayerProfileRow,
    "user_id" | "gender" | "age_group"
  >[];
  const byId = new Map(rows.map((row) => [row.user_id, row]));
  return players.map((player) => {
    const row = byId.get(player.userId);
    return {
      ...player,
      gender: row?.gender ?? null,
      ageGroup: row?.age_group ?? null,
    };
  });
}

/** 최근 함께한 사람: 내가 최근 진행한 3개 매치의 다른 참가자. 최근에 친 순입니다. */
export async function listRecentPartners(): Promise<RecentPartner[]> {
  if (!supabase) return mockRecentPartners();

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
