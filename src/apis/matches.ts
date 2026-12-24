import { supabase } from "@/lib/supabase";
import { mockCourts, mockMyMatches, mockOpenMatches } from "@/mocks/matches";
import { mockMatchPlayers, mockResultMatchCards } from "@/mocks/matchResults";
import type { AgeGroup, Gender } from "./onboarding.types";
import type {
  CancelReason,
  Court,
  MatchCard,
  MatchFormat,
  MatchPlayer,
  MatchState,
  MatchType,
  MyMatch,
  OpenMatchFilter,
  ParticipantSource,
  ParticipantStatus,
  UnderfilledState,
} from "./matches.types";

// 화면은 이 파일의 함수만 부릅니다.
// Supabase가 연결되지 않았으면 최소 목 데이터로 동작하고, 새로고침하면 바꾼 내용이 사라집니다.

/** match_cards 뷰의 한 행입니다. 컬럼 이름은 DB 그대로 snake_case입니다. */
export type MatchCardRow = {
  id: string;
  host_id: string;
  host_nickname: string;
  match_type: MatchType;
  format: MatchFormat;
  starts_at: string;
  ends_at: string;
  court_id: string;
  court_name: string;
  court_district: string;
  court_note: string | null;
  fee_per_person: number;
  capacity: number;
  ntrp_min: number | null;
  ntrp_max: number | null;
  confirmed_count: number;
  active_count: number;
  match_state: MatchState;
  // 아래는 전체 앱 공통 migration에서 match_cards 뷰에 더한 칼럼입니다.
  // list_my_matches 함수는 이 칼럼을 주지 않아서 비어 있을 수 있습니다.
  host_gender?: Gender | null;
  same_gender_only?: boolean | null;
  recruit_male?: number | null;
  recruit_female?: number | null;
  preferred_age_groups?: AgeGroup[] | null;
  recruit_closes_at?: string | null;
  cancel_reason?: CancelReason | null;
  cancel_reason_detail?: string | null;
  canceled_at?: string | null;
  court_address?: string | null;
  court_latitude?: number | string | null;
  court_longitude?: number | string | null;
};

/** list_my_matches 함수가 돌려주는 한 행입니다. */
type MyMatchRow = Omit<MatchCardRow, "id"> & {
  match_id: string;
  my_status: ParticipantStatus;
  my_source: ParticipantSource;
  is_host: boolean;
  payment_due_at: string | null;
  paid_at: string | null;
  status_changed_at: string;
};

/** list_my_match_progress 함수가 돌려주는 한 행입니다. 매치 카드 칼럼이 모두 있습니다. */
type MyMatchStatusRow = Omit<MatchCardRow, "id"> & {
  match_id: string;
  my_status: ParticipantStatus;
  my_source: ParticipantSource;
  is_host: boolean;
  status_changed_at: string;
  underfilled_state: UnderfilledState | null;
};

function toCoordinate(value: number | string | null | undefined) {
  if (value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/** match_cards 뷰 한 행을 화면 타입으로 바꿉니다. 다른 apis 파일에서도 씁니다. */
export function toMatchCard(row: MatchCardRow): MatchCard {
  return {
    id: row.id,
    hostId: row.host_id,
    hostNickname: row.host_nickname,
    matchType: row.match_type,
    format: row.format,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    courtId: row.court_id,
    courtName: row.court_name,
    courtDistrict: row.court_district,
    courtNote: row.court_note,
    feePerPerson: row.fee_per_person,
    capacity: row.capacity,
    ntrpMin: row.ntrp_min,
    ntrpMax: row.ntrp_max,
    confirmedCount: row.confirmed_count,
    activeCount: row.active_count,
    matchState: row.match_state,
    hostGender: row.host_gender ?? null,
    sameGenderOnly: row.same_gender_only ?? false,
    recruitMale: row.recruit_male ?? null,
    recruitFemale: row.recruit_female ?? null,
    preferredAgeGroups: row.preferred_age_groups ?? [],
    recruitClosesAt: row.recruit_closes_at ?? row.starts_at,
    cancelReason: row.cancel_reason ?? null,
    cancelReasonDetail: row.cancel_reason_detail ?? null,
    canceledAt: row.canceled_at ?? null,
    courtAddress: row.court_address ?? null,
    courtLatitude: toCoordinate(row.court_latitude),
    courtLongitude: toCoordinate(row.court_longitude),
  };
}

function toMyMatch(row: MyMatchRow): MyMatch {
  return {
    ...toMatchCard({ ...row, id: row.match_id }),
    myStatus: row.my_status,
    mySource: row.my_source,
    isHost: row.is_host,
    paymentDueAt: row.payment_due_at,
    paidAt: row.paid_at,
    statusChangedAt: row.status_changed_at,
    underfilledState: null,
  };
}

function toMyMatchStatus(row: MyMatchStatusRow): MyMatch {
  return {
    ...toMatchCard({ ...row, id: row.match_id }),
    myStatus: row.my_status,
    mySource: row.my_source,
    isHost: row.is_host,
    paymentDueAt: null,
    paidAt: null,
    statusChangedAt: row.status_changed_at,
    underfilledState: row.underfilled_state,
  };
}

let mockMine = mockMyMatches();

/** Supabase가 없을 때 내가 연 매치 함수(matchManage.ts)가 목 매치를 바꿀 때 씁니다. */
export function updateMockMyMatch(
  matchId: string,
  update: (match: MyMatch) => MyMatch,
) {
  mockMine = mockMine.map((match) =>
    match.id === matchId ? update(match) : match,
  );
}

/** 코트 목록 (경기 제안 시트의 코트 선택지) */
export async function listCourts(): Promise<Court[]> {
  if (!supabase) return mockCourts;

  const { data, error } = await supabase
    .from("courts")
    .select("id, name, district")
    .order("name");
  if (error) throw error;
  return data as Court[];
}

/**
 * 모집중이고 아직 시작하지 않은 매치. 시작 시각 순입니다.
 * 랭킹 매치 상대 찾기는 matchType: "RANKING", 경기 제안 시트의 '내가 연 매치'는 hostId를 줍니다.
 */
export async function listOpenMatches(
  filter: OpenMatchFilter = {},
): Promise<MatchCard[]> {
  if (!supabase) {
    return mockOpenMatches().filter(
      (match) =>
        (!filter.matchType || match.matchType === filter.matchType) &&
        (!filter.hostId || match.hostId === filter.hostId),
    );
  }

  let query = supabase
    .from("match_cards")
    .select("*")
    .eq("match_state", "RECRUITING")
    .gt("starts_at", new Date().toISOString())
    .order("starts_at");
  if (filter.matchType) query = query.eq("match_type", filter.matchType);
  if (filter.hostId) query = query.eq("host_id", filter.hostId);

  const { data, error } = await query;
  if (error) throw error;
  return (data as MatchCardRow[]).map(toMatchCard);
}

/** 매치 카드 한 장 (결과 입력·확인 화면의 경기 정보 등) */
export async function getMatchCard(matchId: string): Promise<MatchCard | null> {
  if (!supabase) {
    return (
      [...mockOpenMatches(), ...mockMine, ...mockResultMatchCards()].find(
        (match) => match.id === matchId,
      ) ?? null
    );
  }

  const { data, error } = await supabase
    .from("match_cards")
    .select("*")
    .eq("id", matchId)
    .maybeSingle<MatchCardRow>();
  if (error) throw error;
  return data ? toMatchCard(data) : null;
}

/** match_participants 조회 한 행입니다. player_profiles는 user_id로 이어 붙입니다. */
type MatchPlayerRow = {
  user_id: string;
  player_profiles: { nickname: string } | null;
};

/** 경기에 확정된 참가자 (결과 입력 화면의 상대 이름, 복식 파트너 고르기) */
export async function listMatchPlayers(
  matchId: string,
): Promise<MatchPlayer[]> {
  if (!supabase) return mockMatchPlayers(matchId);

  const { data, error } = await supabase
    .from("match_participants")
    .select("user_id, player_profiles(nickname)")
    .eq("match_id", matchId)
    .eq("status", "CONFIRMED")
    .order("created_at");
  if (error) throw error;
  return (data as unknown as MatchPlayerRow[]).map((row) => ({
    userId: row.user_id,
    nickname: row.player_profiles?.nickname ?? "알 수 없음",
  }));
}

/**
 * 매치 현황·참여 대기: 내 참가 기록. 시작 시각 순입니다.
 * 수락 대기·확정은 모두, 끝난 신청(거절됨·취소함·만료)은 7일 동안만 옵니다.
 * 매치 현황 화면은 공통 기반 칼럼까지 주는 listMyMatchStatus를 씁니다.
 */
export async function listMyMatches(): Promise<MyMatch[]> {
  if (!supabase) return mockMine;

  const { data, error } = await supabase.rpc("list_my_matches");
  if (error) throw error;
  return (data as MyMatchRow[]).map(toMyMatch);
}

/** 매치 신청 (수락 대기) */
export async function applyToMatch(matchId: string): Promise<void> {
  if (!supabase) return;

  const { error } = await supabase.rpc("apply_to_match", {
    p_match_id: matchId,
  });
  if (error) throw error;
}

/** 신청 취소: 수락 대기, 또는 경기 시작 전의 참가 확정(신청·제안 수락) */
export async function cancelMatchApplication(matchId: string): Promise<void> {
  if (!supabase) {
    mockMine = mockMine.map((match) =>
      match.id === matchId
        ? {
            ...match,
            myStatus: "CANCELED",
            statusChangedAt: new Date().toISOString(),
            confirmedCount:
              match.myStatus === "CONFIRMED"
                ? match.confirmedCount - 1
                : match.confirmedCount,
            activeCount:
              match.myStatus === "CONFIRMED"
                ? match.activeCount - 1
                : match.activeCount,
            matchState:
              match.matchState === "CONFIRMED"
                ? "RECRUITING"
                : match.matchState,
          }
        : match,
    );
    return;
  }

  const { error } = await supabase.rpc("cancel_match_application", {
    p_match_id: matchId,
  });
  if (error) throw error;
}

/**
 * 매치 현황·참여 대기: 내 참가 기록과 매치 카드. 시작 시각 순입니다.
 * 수락 대기·확정은 모두(취소된 매치 포함), 끝난 신청(거절·취소·만료)은 7일 동안만 옵니다.
 * 부를 때 DB가 답 없는 신청(24시간)을 만료로, 마감이 지난 인원 미달 매치를 다음 단계로 정리합니다.
 */
export async function listMyMatchStatus(): Promise<MyMatch[]> {
  if (!supabase) return mockMine;

  const { data, error } = await supabase.rpc("list_my_match_progress");
  if (error) throw error;
  return (data as MyMatchStatusRow[]).map(toMyMatchStatus);
}

/** 신청 현황·내가 연 매치: 매치 한 건의 내 기록. 내가 참가하지 않은 매치면 null */
export async function getMyMatchStatus(
  matchId: string,
): Promise<MyMatch | null> {
  if (!supabase) return mockMine.find((match) => match.id === matchId) ?? null;

  const { data, error } = await supabase.rpc("list_my_match_progress", {
    p_match_id: matchId,
  });
  if (error) throw error;
  const [row] = data as MyMatchStatusRow[];
  return row ? toMyMatchStatus(row) : null;
}
