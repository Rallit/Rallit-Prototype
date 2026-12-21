import { withoutPastDates } from "@/features/home/filter";
import { supabase } from "@/lib/supabase";
import { mockHomeMatches, mockMatchParticipants } from "@/mocks/home";
import { mockMyMatches } from "@/mocks/matches";
import type {
  HomeFilter,
  HomeSort,
  MatchDetail,
  MatchOrigin,
  MatchParticipant,
  MyParticipation,
  SavedTimeRange,
} from "./home.types";
import {
  applyToMatch,
  getMatchCard,
  toMatchCard,
  type MatchCardRow,
} from "./matches";
import type {
  MatchCard,
  MatchFormat,
  ParticipantSource,
  ParticipantStatus,
} from "./matches.types";
import type { Ntrp } from "./onboarding.types";

// 홈(매치 찾기)과 매치 상세에서 쓰는 함수입니다.
// Supabase가 연결되지 않았으면 최소 목 데이터로 동작하고, 새로고침하면 바꾼 내용이 사라집니다.

/** 저장 시간대는 5개까지 둡니다. 더 저장하면 가장 오래된 것을 지웁니다. */
export const MAX_SAVED_TIME_RANGES = 5;

let mockFilter: HomeFilter | null = null;
let mockFavorites: string[] = ["마포구", "서초구"];
let mockTimeRanges: SavedTimeRange[] = [
  { id: "mock-time-1", startHour: 16, endHour: 19 },
];

/**
 * 홈 목록: 공개 모집 중이고 신청 마감 전인 매치. 내가 연 매치는 뺍니다. 시작 시각 순입니다.
 * 필터와 정렬은 화면에서 바로 바꿀 수 있게 features/home에서 합니다.
 */
export async function listHomeMatches(userId: string): Promise<MatchCard[]> {
  if (!supabase) {
    return mockHomeMatches().filter((match) => match.hostId !== userId);
  }

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("match_cards")
    .select("*")
    .eq("origin", "HOST")
    .eq("match_state", "RECRUITING")
    .neq("host_id", userId)
    .gt("starts_at", now)
    .gt("recruit_closes_at", now)
    .order("starts_at")
    .limit(200);
  if (error) throw error;
  return (data as MatchCardRow[]).map(toMatchCard);
}

/** 매치 상세의 매치 정보. 목 모드에서는 홈 목록과 매치 현황의 목 매치에서 찾고, 모두 공개 모집으로 봅니다. */
export async function getMatchDetail(
  matchId: string,
): Promise<MatchDetail | null> {
  if (!supabase) {
    const found =
      [...mockHomeMatches(), ...mockMyMatches()].find(
        (match) => match.id === matchId,
      ) ?? (await getMatchCard(matchId));
    return found ? { ...found, origin: "HOST" } : null;
  }

  const { data, error } = await supabase
    .from("match_cards")
    .select("*")
    .eq("id", matchId)
    .maybeSingle<MatchCardRow & { origin: MatchOrigin }>();
  if (error) throw error;
  return data ? { ...toMatchCard(data), origin: data.origin } : null;
}

type HomeFilterRow = {
  sort: HomeSort;
  dates: string[];
  start_hour: number | null;
  end_hour: number | null;
  districts: string[];
  formats: MatchFormat[];
  same_gender_only: boolean;
  ntrp_min: number | string | null;
  ntrp_max: number | string | null;
  ranking_only: boolean;
};

function toNumber(value: number | string | null) {
  return value === null ? null : Number(value);
}

function toHomeFilter(row: HomeFilterRow): HomeFilter {
  return {
    sort: row.sort,
    dates: row.dates,
    startHour: row.start_hour,
    endHour: row.end_hour,
    districts: row.districts,
    formats: row.formats,
    sameGenderOnly: row.same_gender_only,
    ntrpMin: toNumber(row.ntrp_min),
    ntrpMax: toNumber(row.ntrp_max),
    rankingOnly: row.ranking_only,
  };
}

/** 마지막으로 적용한 홈 필터. 처음이면 null */
export async function getHomeFilter(): Promise<HomeFilter | null> {
  if (!supabase) return mockFilter && withoutPastDates(mockFilter);

  const { data, error } = await supabase
    .from("home_filters")
    .select(
      "sort, dates, start_hour, end_hour, districts, formats, same_gender_only, ntrp_min, ntrp_max, ranking_only",
    )
    .maybeSingle<HomeFilterRow>();
  if (error) throw error;
  return data ? withoutPastDates(toHomeFilter(data)) : null;
}

/** 적용한 홈 필터를 저장합니다. 다음에 홈을 열면 그대로 보여 줍니다. */
export async function saveHomeFilter(
  filter: HomeFilter,
  userId: string,
): Promise<void> {
  if (!supabase) {
    mockFilter = filter;
    return;
  }

  const { error } = await supabase.from("home_filters").upsert({
    user_id: userId,
    sort: filter.sort,
    dates: filter.dates,
    start_hour: filter.startHour,
    end_hour: filter.endHour,
    districts: filter.districts,
    formats: filter.formats,
    same_gender_only: filter.sameGenderOnly,
    ntrp_min: filter.ntrpMin,
    ntrp_max: filter.ntrpMax,
    ranking_only: filter.rankingOnly,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

/** 주 활동지역 시트의 즐겨찾기 지역. 추가한 순서입니다. */
export async function listFavoriteDistricts(): Promise<string[]> {
  if (!supabase) return mockFavorites;

  const { data, error } = await supabase
    .from("home_favorite_districts")
    .select("district")
    .order("created_at");
  if (error) throw error;
  return (data as { district: string }[]).map((row) => row.district);
}

export async function addFavoriteDistrict(
  district: string,
  userId: string,
): Promise<void> {
  if (!supabase) {
    if (!mockFavorites.includes(district)) {
      mockFavorites = [...mockFavorites, district];
    }
    return;
  }

  const { error } = await supabase
    .from("home_favorite_districts")
    .upsert(
      { user_id: userId, district },
      { onConflict: "user_id,district", ignoreDuplicates: true },
    );
  if (error) throw error;
}

export async function removeFavoriteDistrict(
  district: string,
  userId: string,
): Promise<void> {
  if (!supabase) {
    mockFavorites = mockFavorites.filter((item) => item !== district);
    return;
  }

  const { error } = await supabase
    .from("home_favorite_districts")
    .delete()
    .eq("user_id", userId)
    .eq("district", district);
  if (error) throw error;
}

type SavedTimeRangeRow = { id: string; start_hour: number; end_hour: number };

/** 일시 시트에 저장한 시간대. 최근에 저장한 순입니다. */
export async function listSavedTimeRanges(): Promise<SavedTimeRange[]> {
  if (!supabase) return mockTimeRanges;

  const { data, error } = await supabase
    .from("home_saved_time_ranges")
    .select("id, start_hour, end_hour")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as SavedTimeRangeRow[]).map((row) => ({
    id: row.id,
    startHour: row.start_hour,
    endHour: row.end_hour,
  }));
}

/**
 * 시간대를 저장합니다. 이미 있으면 그대로 두고,
 * 5개를 넘으면 가장 오래된 것을 지웁니다. 저장한 뒤의 목록을 돌려줍니다.
 */
export async function saveTimeRange(
  startHour: number,
  endHour: number,
  userId: string,
): Promise<SavedTimeRange[]> {
  if (!supabase) {
    if (
      !mockTimeRanges.some(
        (range) => range.startHour === startHour && range.endHour === endHour,
      )
    ) {
      mockTimeRanges = [
        { id: `mock-time-${Date.now()}`, startHour, endHour },
        ...mockTimeRanges,
      ].slice(0, MAX_SAVED_TIME_RANGES);
    }
    return mockTimeRanges;
  }

  const { error } = await supabase
    .from("home_saved_time_ranges")
    .upsert(
      { user_id: userId, start_hour: startHour, end_hour: endHour },
      { onConflict: "user_id,start_hour,end_hour", ignoreDuplicates: true },
    );
  if (error) throw error;

  const ranges = await listSavedTimeRanges();
  const overflow = ranges.slice(MAX_SAVED_TIME_RANGES);
  if (overflow.length > 0) {
    const { error: deleteError } = await supabase
      .from("home_saved_time_ranges")
      .delete()
      .in(
        "id",
        overflow.map((range) => range.id),
      );
    if (deleteError) throw deleteError;
  }
  return ranges.slice(0, MAX_SAVED_TIME_RANGES);
}

type ParticipantRow = {
  user_id: string;
  source: ParticipantSource;
  player_profiles: {
    nickname: string;
    ntrp: Ntrp | null;
    tennis_started_on: string | null;
  } | null;
};

/** "2024-03-01" -> "2024-03" */
function toYearMonth(date: string | null) {
  return date ? date.slice(0, 7) : null;
}

/** 매치 상세의 참가자 카드: 확정·입금 대기 참가자. 호스트를 먼저, 그다음 들어온 순입니다. */
export async function listMatchParticipants(
  match: MatchCard,
): Promise<MatchParticipant[]> {
  if (!supabase) return mockMatchParticipants(match);

  const { data, error } = await supabase
    .from("match_participants")
    .select(
      "user_id, source, player_profiles(nickname, ntrp, tennis_started_on)",
    )
    .eq("match_id", match.id)
    .in("status", ["CONFIRMED", "PAYMENT_PENDING"])
    .order("created_at");
  if (error) throw error;
  return (data as unknown as ParticipantRow[])
    .map((row) => ({
      userId: row.user_id,
      nickname: row.player_profiles?.nickname ?? "알 수 없음",
      ntrp: row.player_profiles?.ntrp ?? null,
      tennisStartedOn: toYearMonth(
        row.player_profiles?.tennis_started_on ?? null,
      ),
      isHost: row.user_id === match.hostId,
    }))
    .sort((a, b) => Number(b.isHost) - Number(a.isHost));
}

const mockParticipations = new Map<string, MyParticipation>();

/** 이 매치에서 내 참가 기록. 신청한 적이 없으면 null */
export async function getMyParticipation(
  matchId: string,
  userId: string,
): Promise<MyParticipation | null> {
  if (!supabase) {
    const mine = mockMyMatches().find((match) => match.id === matchId);
    if (mine) return { status: mine.myStatus, source: mine.mySource };
    return mockParticipations.get(matchId) ?? null;
  }

  const { data, error } = await supabase
    .from("match_participants")
    .select("status, source")
    .eq("match_id", matchId)
    .eq("user_id", userId)
    .maybeSingle<{ status: ParticipantStatus; source: ParticipantSource }>();
  if (error) throw error;
  return data;
}

/** 매치 상세의 [신청하기]. 호스트가 수락할 때까지 수락 대기(PENDING)로 들어갑니다. */
export async function applyFromMatchDetail(matchId: string): Promise<void> {
  await applyToMatch(matchId);
  if (!supabase) {
    mockParticipations.set(matchId, {
      status: "PENDING",
      source: "APPLICATION",
    });
  }
}
