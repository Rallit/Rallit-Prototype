import { supabase } from "@/lib/supabase";
import { mockTakenNickname } from "@/mocks/authUser";
import { mockLastMatchAt, mockMatchHistory, mockMyAccount } from "@/mocks/my";
import { toAuthUser, type ProfileRow } from "./auth";
import type { AuthUser, SocialProvider } from "./auth.types";
import { getMatchCard, toMatchCard, type MatchCardRow } from "./matches";
import type { MatchState, ParticipantStatus } from "./matches.types";
import type {
  MatchHistoryItem,
  MatchHistoryState,
  MyAccount,
  MyMatchPoints,
  MyProfileInput,
} from "./my.types";
import { getPlayerProfile, savePlayerPreferences } from "./players";
import type { PointOutcome } from "./rankings.types";

// 화면은 이 파일의 함수만 부릅니다.
// Supabase가 연결되지 않았으면 최소 목 데이터로 동작하고, 새로고침하면 바꾼 내용이 사라집니다.

/** 프로필 수정에서 닉네임이 이미 쓰이고 있을 때 던집니다. */
export class MyNicknameTakenError extends Error {
  constructor() {
    super("이미 있는 닉네임이에요");
  }
}

/** list_my_match_history 함수가 돌려주는 한 행입니다. */
type MatchHistoryRow = Pick<
  MatchCardRow,
  | "id"
  | "host_id"
  | "host_nickname"
  | "match_type"
  | "format"
  | "starts_at"
  | "ends_at"
  | "court_id"
  | "court_name"
  | "court_district"
  | "court_note"
  | "fee_per_person"
  | "capacity"
  | "ntrp_min"
  | "ntrp_max"
  | "confirmed_count"
  | "active_count"
  | "match_state"
  | "cancel_reason"
  | "canceled_at"
> & {
  is_host: boolean;
  my_status: ParticipantStatus | null;
  history_state: MatchHistoryState;
};

function toNumber(value: number | string | null) {
  return value === null ? null : Number(value);
}

function toHistoryItem(row: MatchHistoryRow): MatchHistoryItem {
  return {
    ...toMatchCard({
      ...row,
      ntrp_min: toNumber(row.ntrp_min),
      ntrp_max: toNumber(row.ntrp_max),
    }),
    isHost: row.is_host,
    myStatus: row.my_status,
    historyState: row.history_state,
  };
}

/** list_my_match_history의 history_state와 같은 규칙. 끝났지만 확정 2명 미만이면 열리지 않은 매치라 취소로 봅니다. */
function historyStateOf(match: {
  matchState: MatchState;
  confirmedCount: number;
}): MatchHistoryState {
  if (match.matchState === "CANCELED") return "CANCELED";
  if (match.matchState === "FINISHED") {
    return match.confirmedCount < 2 ? "CANCELED" : "FINISHED";
  }
  return "ONGOING";
}

const mockHistory = mockMatchHistory();

/**
 * 지난 매치(MY-02-01)와 마이 메인(MY-01-01)의 매치 이력. 시작 시각이 늦은 순입니다.
 * 내가 연 매치는 모두, 참가한 매치는 끝났거나(완료) 취소된 것만 옵니다.
 */
export async function listMyMatchHistory(): Promise<MatchHistoryItem[]> {
  if (!supabase) return mockHistory;

  const { data, error } = await supabase.rpc("list_my_match_history");
  if (error) throw error;
  return (data as MatchHistoryRow[]).map(toHistoryItem);
}

/** 지난 매치 상세(MY-02-02)의 매치와 내 참가 상태. 매치가 없으면 null입니다. */
export async function getMyPastMatch(
  matchId: string,
  userId: string,
): Promise<MatchHistoryItem | null> {
  if (!supabase) {
    return mockHistory.find((match) => match.id === matchId) ?? null;
  }

  const [match, participant] = await Promise.all([
    getMatchCard(matchId),
    supabase
      .from("match_participants")
      .select("status")
      .eq("match_id", matchId)
      .eq("user_id", userId)
      .maybeSingle<{ status: ParticipantStatus }>(),
  ]);
  if (participant.error) throw participant.error;
  if (!match) return null;
  return {
    ...match,
    isHost: match.hostId === userId,
    myStatus: participant.data?.status ?? null,
    historyState: historyStateOf(match),
  };
}

/** 지난 매치 상세의 내 포인트 기록. 포인트가 없는 매치(결과 전, 취소)는 null입니다. */
export async function getMyMatchPoints(
  matchId: string,
  userId: string,
): Promise<MyMatchPoints | null> {
  if (!supabase) {
    return mockHistory.some(
      (match) => match.id === matchId && match.historyState === "FINISHED",
    )
      ? { outcome: "WIN", points: 4 }
      : null;
  }

  const { data, error } = await supabase
    .from("ranking_points")
    .select("outcome, points")
    .eq("match_id", matchId)
    .eq("user_id", userId)
    .maybeSingle<{ outcome: PointOutcome; points: number }>();
  if (error) throw error;
  return data;
}

/**
 * 플레이어의 최근 매치 시각('최근 매치: 8일 전'). 끝난 매치가 없으면 null입니다.
 * 확정 참가하고 취소되지 않은 매치의 시작 시각입니다.
 */
export async function getPlayerLastMatchAt(
  userId: string,
): Promise<string | null> {
  if (!supabase) return mockLastMatchAt();

  const { data, error } = await supabase.rpc("get_player_last_match_at", {
    p_user_id: userId,
  });
  if (error) throw error;
  return (data as string | null) ?? null;
}

/**
 * 프로필 수정의 기본 정보(닉네임, 성별, 연령대, 구력, NTRP) 저장.
 * 공개 프로필(player_profiles)에는 DB 트리거가 같은 값을 옮깁니다.
 * 닉네임이 이미 있으면 MyNicknameTakenError를 던집니다.
 */
export async function updateMyProfile(
  user: AuthUser,
  input: MyProfileInput,
): Promise<AuthUser> {
  if (!supabase) {
    if (input.nickname === mockTakenNickname) throw new MyNicknameTakenError();
    const { nickname, ...profile } = input;
    return { ...user, nickname, profile };
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({
      nickname: input.nickname,
      gender: input.gender,
      age_group: input.ageGroup,
      tennis_started_on: `${input.tennisStartedOn}-01`,
      ntrp: input.ntrp,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id)
    .select()
    .single<ProfileRow>();

  // 23505: 같은 닉네임이 이미 있어 unique 제약에 걸렸습니다.
  if (error?.code === "23505") throw new MyNicknameTakenError();
  if (error) throw error;
  return toAuthUser(data);
}

/** 설정의 경기 제안 받기. 바뀐 값을 돌려줍니다. */
export async function setAcceptsProposals(
  accepts: boolean,
  userId: string,
): Promise<boolean> {
  if (!supabase) {
    const current = await getPlayerProfile(userId);
    if (!current) return accepts;
    const saved = await savePlayerPreferences(
      {
        activityDistricts: current.activityDistricts,
        preferredTimeSlots: current.preferredTimeSlots,
        preferredFormats: current.preferredFormats,
        sameGenderOnly: current.sameGenderOnly,
        acceptsProposals: accepts,
      },
      userId,
    );
    return saved.acceptsProposals;
  }

  const { data, error } = await supabase.rpc("set_accepts_proposals", {
    p_accepts: accepts,
  });
  if (error) throw error;
  return data === true;
}

function toProvider(value: unknown): SocialProvider | null {
  return value === "kakao" || value === "google" ? value : null;
}

/** 설정의 내 계정: 로그인 방법, 이메일, 가입일. 본인 정보만 읽습니다. */
export async function getMyAccount(): Promise<MyAccount> {
  if (!supabase) return mockMyAccount;

  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  const { user } = data;
  return {
    provider: toProvider(user.app_metadata.provider),
    email: user.email ?? null,
    createdAt: user.created_at ?? null,
  };
}
