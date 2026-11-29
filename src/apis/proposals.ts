import { supabase } from "@/lib/supabase";
import { mockProposals } from "@/mocks/proposals";
import type { MatchFormat, MatchType } from "./matches.types";
import { hasMockDemoActivity } from "./players";
import type { Ntrp } from "./onboarding.types";
import type {
  AcceptProposalResult,
  MatchProposal,
  ProposalDirection,
  ProposalMode,
  ProposalStatus,
  SendProposalInput,
} from "./proposals.types";

// 화면은 이 파일의 함수만 부릅니다.
// 응답 기한이 지난 제안은 DB 함수가 읽을 때 '기한 만료'로 바꿉니다(지연 처리).
// Supabase가 연결되지 않았으면 최소 목 데이터로 동작합니다.

/** list_my_proposals 함수가 돌려주는 한 행입니다. */
type MatchProposalRow = {
  id: string;
  direction: ProposalDirection;
  status: ProposalStatus;
  mode: ProposalMode;
  counterpart_id: string;
  counterpart_nickname: string;
  counterpart_ntrp: Ntrp | null;
  counterpart_tennis_started_on: string | null;
  counterpart_month_rank: number | null;
  match_id: string | null;
  match_type: MatchType;
  format: MatchFormat;
  starts_at: string;
  ends_at: string;
  court_id: string;
  court_name: string;
  court_district: string;
  court_note: string | null;
  fee_per_person: number;
  ntrp_min: number | null;
  ntrp_max: number | null;
  message: string | null;
  respond_by: string;
  responded_at: string | null;
  created_at: string;
};

type AcceptProposalRow = {
  match_id: string;
  participant_status: AcceptProposalResult["participantStatus"];
  payment_due_at: string | null;
  canceled_application_count: number;
};

function toMatchProposal(row: MatchProposalRow): MatchProposal {
  return {
    id: row.id,
    direction: row.direction,
    status: row.status,
    mode: row.mode,
    counterpartId: row.counterpart_id,
    counterpartNickname: row.counterpart_nickname,
    counterpartNtrp: row.counterpart_ntrp,
    counterpartTennisStartedOn: row.counterpart_tennis_started_on
      ? row.counterpart_tennis_started_on.slice(0, 7)
      : null,
    counterpartMonthRank: row.counterpart_month_rank,
    matchId: row.match_id,
    matchType: row.match_type,
    format: row.format,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    courtId: row.court_id,
    courtName: row.court_name,
    courtDistrict: row.court_district,
    courtNote: row.court_note,
    feePerPerson: row.fee_per_person,
    ntrpMin: row.ntrp_min,
    ntrpMax: row.ntrp_max,
    message: row.message,
    respondBy: row.respond_by,
    respondedAt: row.responded_at,
    createdAt: row.created_at,
  };
}

let mockList = mockProposals();

function updateMock(id: string, change: Partial<MatchProposal>) {
  mockList = mockList.map((proposal) =>
    proposal.id === id ? { ...proposal, ...change } : proposal,
  );
}

/**
 * 받은 제안과 보낸 제안. 최근 순입니다.
 * 응답 대기 제안과, 응답·만료 후 7일이 지나지 않았고 내가 지우지 않은 제안이 옵니다.
 */
export async function listMyProposals(): Promise<MatchProposal[]> {
  if (!supabase) return hasMockDemoActivity() ? mockList : [];

  const { data, error } = await supabase.rpc("list_my_proposals");
  if (error) throw error;
  return (data as MatchProposalRow[]).map(toMatchProposal);
}

/**
 * 경기 제안 보내기. 내 프로필이 미완성이면 RPC_ERROR.PROFILE_INCOMPLETE(RL001)를 던집니다.
 * 같은 사람에게 응답 대기 제안이 이미 있으면 RPC_ERROR.DUPLICATE(RL007)를 던집니다.
 */
export async function sendProposal(input: SendProposalInput): Promise<void> {
  if (!supabase) return;

  const args =
    input.mode === "EXISTING_MATCH"
      ? { p_match_id: input.matchId }
      : {
          p_starts_at: input.startsAt,
          p_ends_at: input.endsAt,
          p_court_id: input.courtId,
          p_court_note: input.courtNote ?? null,
          p_format: input.format,
          p_fee_per_person: input.feePerPerson,
          p_is_ranking: input.isRanking,
        };
  const { error } = await supabase.rpc("send_match_proposal", {
    p_receiver_id: input.receiverId,
    p_message: input.message ?? null,
    ...args,
  });
  if (error) throw error;
}

/**
 * 받은 제안 수락. 호스트 재승인 없이 바로 입금 대기가 되고(참가비 0원이면 확정),
 * 같은 시간대의 내 수락 대기 신청은 자동으로 취소됩니다.
 * 정원이 찼으면 RPC_ERROR.MATCH_FULL(RL002), 기한이 지났으면 RPC_ERROR.DEADLINE_PASSED(RL003)를 던집니다.
 */
export async function acceptProposal(
  proposalId: string,
): Promise<AcceptProposalResult> {
  if (!supabase) {
    updateMock(proposalId, {
      status: "ACCEPTED",
      respondedAt: new Date().toISOString(),
    });
    return {
      matchId: "mock-match-from-proposal",
      participantStatus: "PAYMENT_PENDING",
      paymentDueAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      canceledApplicationCount: 0,
    };
  }

  const { data, error } = await supabase
    .rpc("accept_match_proposal", { p_proposal_id: proposalId })
    .single<AcceptProposalRow>();
  if (error) throw error;
  return {
    matchId: data.match_id,
    participantStatus: data.participant_status,
    paymentDueAt: data.payment_due_at,
    canceledApplicationCount: data.canceled_application_count,
  };
}

/** 받은 제안 거절 */
export async function rejectProposal(proposalId: string): Promise<void> {
  if (!supabase) {
    updateMock(proposalId, {
      status: "REJECTED",
      respondedAt: new Date().toISOString(),
    });
    return;
  }

  const { error } = await supabase.rpc("reject_match_proposal", {
    p_proposal_id: proposalId,
  });
  if (error) throw error;
}

/** 거절·만료된 제안을 내 목록에서 지웁니다(X). 상대에게는 알리지 않습니다. */
export async function hideProposal(proposalId: string): Promise<void> {
  if (!supabase) {
    mockList = mockList.filter((proposal) => proposal.id !== proposalId);
    return;
  }

  const { error } = await supabase.rpc("hide_match_proposal", {
    p_proposal_id: proposalId,
  });
  if (error) throw error;
}
