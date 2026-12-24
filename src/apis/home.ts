import {
  DEFAULT_HOME_FILTER,
  MAX_SAVED_TIME_RANGES,
  conditionFilterCount,
  visibleHomeMatches,
  withoutPastDates,
} from "@/features/home/filter";
import { supabase } from "@/lib/supabase";
import {
  mockFinishedMatches,
  mockHomeMatches,
  mockMatchParticipants,
} from "@/mocks/home";
import { mockMyMatches } from "@/mocks/matches";
import type {
  FinishedMatch,
  HomeCondition,
  HomeFilter,
  HomeMatchPage,
  HomeSort,
  MatchDetail,
  MatchOrigin,
  MatchParticipant,
  MyParticipation,
  SavedHomeFilter,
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
  MatchType,
  ParticipantSource,
  ParticipantStatus,
} from "./matches.types";
import type { Gender, Ntrp } from "./onboarding.types";
import { getPlayerProfile } from "./players";

// 홈(매치 찾기)과 매치 상세에서 쓰는 함수입니다.
// Supabase가 연결되지 않았으면 최소 목 데이터로 동작하고, 새로고침하면 바꾼 내용이 사라집니다.

/** 홈 목록은 10개씩 불러와 이어 붙입니다. */
const HOME_PAGE_SIZE = 10;

let mockFilter: HomeFilter | null = null;
let mockLastCondition: HomeCondition | null = null;
let mockFavorites: string[] = ["마포구", "서초구"];
let mockTimeRanges: SavedTimeRange[] = [
  { id: "mock-time-1", startHour: 16, endHour: 19 },
];

/**
 * 홈 목록의 한 쪽: 공개 모집 중이고 자리가 남은 앞으로의 매치에 필터와 정렬을 적용합니다. 내가 연 매치는 뺍니다.
 * after(앞 쪽의 마지막 매치 id)를 넘기면 그 다음부터 돌려줍니다.
 */
export async function listHomeMatches(
  userId: string,
  filter: HomeFilter,
  after: string | null = null,
): Promise<HomeMatchPage> {
  if (!supabase) {
    const matches = visibleHomeMatches(
      mockHomeMatches().filter((match) => match.hostId !== userId),
      filter,
      await getPlayerProfile(userId),
    );
    const start = matches.findIndex((match) => match.id === after) + 1;
    return toPage(matches.slice(start, start + HOME_PAGE_SIZE + 1));
  }

  const { data, error } = await supabase.rpc("list_home_matches", {
    p_sort: filter.sort,
    p_dates: filter.dates,
    p_start_hour: filter.startHour,
    p_end_hour: filter.endHour,
    p_districts: filter.districts,
    p_formats: filter.formats,
    p_same_gender_only: filter.sameGenderOnly,
    p_ntrp_min: filter.ntrpMin,
    p_ntrp_max: filter.ntrpMax,
    p_ranking_only: filter.rankingOnly,
    p_after: after,
    p_limit: HOME_PAGE_SIZE + 1,
  });
  if (error) throw error;
  return toPage((data as MatchCardRow[]).map(toMatchCard));
}

/** 하나 더 받아 온 목록으로 다음 쪽이 있는지 봅니다. */
function toPage(matches: MatchCard[]): HomeMatchPage {
  return {
    matches: matches.slice(0, HOME_PAGE_SIZE),
    hasMore: matches.length > HOME_PAGE_SIZE,
  };
}

type FinishedMatchRow = {
  match_id: string;
  match_type: MatchType;
  format: MatchFormat;
  starts_at: string;
  ends_at: string;
  closes_at: string;
  court_name: string;
  fee_per_person: number;
  ntrp_min: number | string | null;
  ntrp_max: number | string | null;
  same_gender_only: boolean;
  host_gender: Gender | null;
};

/** 종료 매치: 끝난 지 72시간이 안 됐고 결과가 확정되지 않은 내 경기. 남은 시간이 짧은 순입니다. */
export async function listMyFinishedMatches(): Promise<FinishedMatch[]> {
  if (!supabase) return mockFinishedMatches();

  const { data, error } = await supabase.rpc("list_my_finished_matches");
  if (error) throw error;
  return (data as FinishedMatchRow[]).map((row) => ({
    matchId: row.match_id,
    matchType: row.match_type,
    format: row.format,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    closesAt: row.closes_at,
    courtName: row.court_name,
    feePerPerson: row.fee_per_person,
    ntrpMin: toNumber(row.ntrp_min),
    ntrpMax: toNumber(row.ntrp_max),
    sameGenderOnly: row.same_gender_only,
    hostGender: row.host_gender,
  }));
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

function toSavedFilter(row: HomeFilterRow): SavedHomeFilter {
  const condition: HomeCondition = {
    formats: row.formats,
    sameGenderOnly: row.same_gender_only,
    ntrpMin: toNumber(row.ntrp_min),
    ntrpMax: toNumber(row.ntrp_max),
  };
  return {
    filter: withoutPastDates({
      ...DEFAULT_HOME_FILTER,
      sort: row.sort,
      dates: row.dates,
      startHour: row.start_hour,
      endHour: row.end_hour,
      districts: row.districts,
      rankingOnly: row.ranking_only,
    }),
    lastCondition: conditionFilterCount(condition) > 0 ? condition : null,
  };
}

/** 마지막으로 적용한 홈 필터와 조건. 저장한 적이 없으면 null */
export async function getSavedHomeFilter(): Promise<SavedHomeFilter | null> {
  if (!supabase) {
    if (!mockFilter && !mockLastCondition) return null;
    return {
      filter: withoutPastDates({
        ...(mockFilter ?? DEFAULT_HOME_FILTER),
        formats: [],
        sameGenderOnly: false,
        ntrpMin: null,
        ntrpMax: null,
      }),
      lastCondition: mockLastCondition,
    };
  }

  const { data, error } = await supabase
    .from("home_filters")
    .select(
      "sort, dates, start_hour, end_hour, districts, formats, same_gender_only, ntrp_min, ntrp_max, ranking_only",
    )
    .maybeSingle<HomeFilterRow>();
  if (error) throw error;
  return data ? toSavedFilter(data) : null;
}

/** 적용한 홈 필터를 저장합니다. 다음에 홈을 열면 그대로 보여 줍니다. 조건은 saveLastCondition이 따로 저장합니다. */
export async function saveHomeFilter(
  filter: HomeFilter,
  userId: string,
): Promise<void> {
  if (!supabase) {
    mockFilter = filter;
    return;
  }

  // 넘기지 않은 칼럼(조건)은 저장된 값이 그대로 남습니다.
  const { error } = await supabase.from("home_filters").upsert({
    user_id: userId,
    sort: filter.sort,
    dates: filter.dates,
    start_hour: filter.startHour,
    end_hour: filter.endHour,
    districts: filter.districts,
    ranking_only: filter.rankingOnly,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

/** 조건 시트에서 적용한 조건을 기억합니다. 조건 시트의 [이전 설정 불러오기]가 다시 꺼내 씁니다. */
export async function saveLastCondition(
  condition: HomeCondition,
  userId: string,
): Promise<void> {
  if (!supabase) {
    mockLastCondition = condition;
    return;
  }

  const { error } = await supabase.from("home_filters").upsert({
    user_id: userId,
    formats: condition.formats,
    same_gender_only: condition.sameGenderOnly,
    ntrp_min: condition.ntrpMin,
    ntrp_max: condition.ntrpMax,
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
 * 시간대를 저장하고 저장한 뒤의 목록을 돌려줍니다. 이미 있으면 그대로 둡니다.
 * 4개가 차 있으면 더 저장하지 않습니다(화면에서 [설정 저장]을 막습니다).
 */
export async function saveTimeRange(
  startHour: number,
  endHour: number,
  userId: string,
): Promise<SavedTimeRange[]> {
  if (!supabase) {
    const saved = mockTimeRanges.some(
      (range) => range.startHour === startHour && range.endHour === endHour,
    );
    if (!saved && mockTimeRanges.length < MAX_SAVED_TIME_RANGES) {
      mockTimeRanges = [
        { id: `mock-time-${Date.now()}`, startHour, endHour },
        ...mockTimeRanges,
      ];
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
  return listSavedTimeRanges();
}

/** 저장한 시간대 하나를 지웁니다. */
export async function removeSavedTimeRange(id: string): Promise<void> {
  if (!supabase) {
    mockTimeRanges = mockTimeRanges.filter((range) => range.id !== id);
    return;
  }

  const { error } = await supabase
    .from("home_saved_time_ranges")
    .delete()
    .eq("id", id);
  if (error) throw error;
}

type ParticipantRow = {
  user_id: string;
  source: ParticipantSource;
  player_profiles: {
    nickname: string;
    ntrp: Ntrp | null;
    tennis_started_on: string | null;
    gender: Gender | null;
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
      "user_id, source, player_profiles(nickname, ntrp, tennis_started_on, gender)",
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
      gender: row.player_profiles?.gender ?? null,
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
