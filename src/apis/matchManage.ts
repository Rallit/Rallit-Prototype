import { supabase } from "@/lib/supabase";
import { mockMatchApplicants } from "@/mocks/matchManage";
import { updateMockMyMatch } from "./matches";
import type {
  CancelMatchInput,
  MatchApplicant,
  UnderfilledDecision,
} from "./matchManage.types";
import type { ParticipantSource, ParticipantStatus } from "./matches.types";
import type { Gender } from "./onboarding.types";

// 내가 연 매치(MCH-02): 신청자 목록, 신청 수락·거절과 되돌리기, 매치 취소, 인원 미달 결정.
// Supabase가 연결되지 않았으면 목 데이터로 동작하고, 새로고침하면 바꾼 내용이 사라집니다.

/** match_participants 조회 한 행입니다. player_profiles는 user_id로 이어 붙입니다. */
type ApplicantRow = {
  user_id: string;
  status: ParticipantStatus;
  source: ParticipantSource;
  status_changed_at: string;
  player_profiles: {
    nickname: string;
    gender: Gender | null;
    ntrp: string | null;
    tennis_started_on: string | null;
  } | null;
};

function toApplicant(row: ApplicantRow): MatchApplicant {
  return {
    userId: row.user_id,
    nickname: row.player_profiles?.nickname ?? "알 수 없음",
    gender: row.player_profiles?.gender ?? null,
    ntrp: row.player_profiles?.ntrp ?? null,
    tennisStartedOn: row.player_profiles?.tennis_started_on ?? null,
    status: row.status,
    source: row.source,
    statusChangedAt: row.status_changed_at,
  };
}

let mockApplicants = mockMatchApplicants();

function setMockStatus(
  matchId: string,
  userId: string,
  status: ParticipantStatus,
) {
  mockApplicants = {
    ...mockApplicants,
    [matchId]: (mockApplicants[matchId] ?? []).map((applicant) =>
      applicant.userId === userId
        ? { ...applicant, status, statusChangedAt: new Date().toISOString() }
        : applicant,
    ),
  };
  const confirmed = mockApplicants[matchId].filter(
    (applicant) => applicant.status === "CONFIRMED",
  ).length;
  updateMockMyMatch(matchId, (match) => ({
    ...match,
    confirmedCount: confirmed,
    activeCount: confirmed,
    matchState:
      match.matchState === "CANCELED"
        ? "CANCELED"
        : confirmed >= match.capacity
          ? "CONFIRMED"
          : "RECRUITING",
  }));
}

/**
 * 내가 연 매치의 신청자와 참가자: 수락 대기와 참가 확정(호스트 포함). 들어온 순서입니다.
 * 호스트는 모든 행을, 다른 사람은 참가 확정 행만 볼 수 있습니다(RLS).
 * 답 없는 신청의 만료 정리는 getMyMatchStatus가 먼저 합니다.
 */
export async function listMatchApplicants(
  matchId: string,
): Promise<MatchApplicant[]> {
  if (!supabase) return mockApplicants[matchId] ?? [];

  const { data, error } = await supabase
    .from("match_participants")
    .select(
      "user_id, status, source, status_changed_at, player_profiles(nickname, gender, ntrp, tennis_started_on)",
    )
    .eq("match_id", matchId)
    .in("status", ["PENDING", "PAYMENT_PENDING", "CONFIRMED"])
    .order("created_at");
  if (error) throw error;
  return (data as unknown as ApplicantRow[]).map(toApplicant);
}

/** 신청 수락(바로 참가 확정)·거절. 정원이나 성별 모집 인원이 찼거나 모집이 끝났으면 수락은 오류입니다. */
export async function respondToApplication(
  matchId: string,
  userId: string,
  accept: boolean,
): Promise<void> {
  if (!supabase) {
    setMockStatus(matchId, userId, accept ? "CONFIRMED" : "REJECTED");
    return;
  }

  const { error } = await supabase.rpc("respond_to_application", {
    p_match_id: matchId,
    p_user_id: userId,
    p_accept: accept,
  });
  if (error) throw error;
}

/** 방금 거절한 신청을 되돌립니다(다시 수락 대기). */
export async function undoApplicationRejection(
  matchId: string,
  userId: string,
): Promise<void> {
  if (!supabase) {
    setMockStatus(matchId, userId, "PENDING");
    return;
  }

  const { error } = await supabase.rpc("undo_application_rejection", {
    p_match_id: matchId,
    p_user_id: userId,
  });
  if (error) throw error;
}

/** 매치 취소. 확정된 참가자에게 취소 사유가 알림으로 갑니다(알림은 DB 트리거가 만듭니다). */
export async function cancelMatch(input: CancelMatchInput): Promise<void> {
  if (!supabase) {
    const now = new Date().toISOString();
    mockApplicants = {
      ...mockApplicants,
      [input.matchId]: (mockApplicants[input.matchId] ?? []).map((applicant) =>
        applicant.status === "PENDING"
          ? { ...applicant, status: "EXPIRED", statusChangedAt: now }
          : applicant,
      ),
    };
    updateMockMyMatch(input.matchId, (match) => ({
      ...match,
      matchState: "CANCELED",
      cancelReason: input.reason,
      cancelReasonDetail:
        input.reason === "OTHER" ? (input.detail ?? "") : null,
      canceledAt: now,
    }));
    return;
  }

  const { error } = await supabase.rpc("cancel_match", {
    p_match_id: input.matchId,
    p_reason: input.reason,
    p_detail: input.reason === "OTHER" ? (input.detail ?? "") : null,
  });
  if (error) throw error;
}

/** 인원 미달 결정: 시작 1시간 전까지 모집 계속(EXTEND) 또는 지금 인원으로 진행(PROCEED) */
export async function decideUnderfilledMatch(
  matchId: string,
  decision: UnderfilledDecision,
): Promise<void> {
  if (!supabase) {
    if (decision === "EXTEND") {
      updateMockMyMatch(matchId, (match) => ({
        ...match,
        recruitClosesAt: new Date(
          new Date(match.startsAt).getTime() - 60 * 60 * 1000,
        ).toISOString(),
        underfilledState: "EXTENDED",
      }));
      return;
    }
    mockApplicants = {
      ...mockApplicants,
      [matchId]: (mockApplicants[matchId] ?? []).map((applicant) =>
        applicant.status === "PENDING"
          ? { ...applicant, status: "EXPIRED" }
          : applicant,
      ),
    };
    updateMockMyMatch(matchId, (match) => ({
      ...match,
      capacity: match.confirmedCount,
      matchState: "CONFIRMED",
      underfilledState: null,
    }));
    return;
  }

  const { error } = await supabase.rpc("decide_underfilled_match", {
    p_match_id: matchId,
    p_decision: decision,
  });
  if (error) throw error;
}
