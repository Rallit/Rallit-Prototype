import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import courtPlaceholder from "../../assets/images/court-placeholder.png";
import clockIcon from "../../assets/icons/clock.svg";
import participantIcon from "../../assets/icons/match-participant.svg";
import {
  acceptProposal,
  listMyProposals,
  rejectProposal,
} from "@/apis/proposals";
import type { MatchProposal } from "@/apis/proposals.types";
import { RPC_ERROR, hasRpcErrorCode } from "@/apis/rpcErrors";
import { StatusMessage } from "@/components/common/StatusMessage";
import { RecommendedPlayerCard } from "@/components/player/RecommendedPlayerCard";
import { ProposalSheet } from "@/components/proposal/ProposalSheet";
import { Badge } from "@/design-system/Badge";
import { Divider } from "@/design-system/Divider";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { matchProgressPath } from "@/features/match/paths";
import {
  errorMessage,
  formatCareer,
  formatMatchDateTime,
  formatNtrp,
  isPast,
} from "@/features/player/format";
import {
  ACCEPTED_TOAST,
  RECEIVED_PROPOSALS_PATH,
  playerProfilePath,
  type SocialToastState,
} from "@/features/player/paths";
import {
  careerNtrpLabel,
  compactDateTime,
  courtAddressLabel,
  genderAgeLabel,
  proposalClosesAt,
  proposalRequirements,
  recruitBadgeLabel,
} from "@/features/social/format";
import {
  readParentBack,
  replacedParentBack,
  type RejectedProposalRouteState,
} from "@/features/social/navigation";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useHorizontalMouseDrag } from "@/hooks/useHorizontalMouseDrag";

async function loadReceived(proposalId: string) {
  const proposals = await listMyProposals();
  return (
    proposals.find(
      (item) => item.id === proposalId && item.direction === "RECEIVED",
    ) ?? null
  );
}

/** setTimeout이 받을 수 있는 가장 긴 시간(약 24일). 이보다 먼 기한은 화면을 다시 열 때 계산합니다. */
const MAX_TIMER_MS = 2_147_000_000;

const ACCEPT_NOTICE =
  "수락하면 바로 참여가 확정돼요.\n같은 시간대에 넣어 둔 신청은 자동으로 취소돼요.";

/** 지금 이 제안에 응답할 수 있는지와 안내 상자 문구 */
function responseState(proposal: MatchProposal) {
  const expired =
    proposal.status === "EXPIRED" ||
    (proposal.status === "PENDING" && isPast(proposalClosesAt(proposal)));
  if (expired) {
    return {
      canAccept: false,
      canReject: false,
      notice: "응답 기한이 지난 제안이에요.",
    };
  }
  if (proposal.status === "ACCEPTED") {
    return {
      canAccept: false,
      canReject: false,
      notice: "이미 수락한 제안이에요.",
    };
  }
  if (proposal.status === "REJECTED") {
    return { canAccept: false, canReject: false, notice: "거절한 제안이에요." };
  }
  if (proposal.status === "CANCELED") {
    return { canAccept: false, canReject: false, notice: "취소된 제안이에요." };
  }
  if (proposal.activeCount >= proposal.capacity) {
    return {
      canAccept: false,
      canReject: true,
      notice: "정원이 다 차서 수락할 수 없어요.",
    };
  }
  return { canAccept: true, canReject: true, notice: ACCEPT_NOTICE };
}

// 받은 제안 상세 (PLY-03-01, 시트를 내린 상태 PLY-03-03)
// 매치 상세 위에 제안 시트를 띄웁니다. 받은 제안 카드와 알림에서 들어옵니다.
// [수락하기]는 결제 없이 바로 참가를 확정하고 매치 진행 화면(MCH-03)으로 갑니다.
// [거절하기]는 받은 제안 목록으로 돌아가 "매치 제안을 거절했어요" 스낵바(PLY-03-02)를 띄웁니다.
export default function ReceivedProposalPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { proposalId = "" } = useParams();
  const [resource, reload] = useAsyncResource(proposalId || null, () =>
    loadReceived(proposalId),
  );
  const [expanded, setExpanded] = useState(true);
  const [sheetHeight, setSheetHeight] = useState(0);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const participantDrag = useHorizontalMouseDrag();
  const onSheetHeightChange = useCallback(
    (height: number) => setSheetHeight(height),
    [],
  );

  const isFirstEntry = location.key === "default";
  // 받은 제안 목록에서 열었으면 목록이 자기 뒤로 가기를 넘겨 줍니다.
  const parentBack = readParentBack(location.state);

  const goBack = () =>
    isFirstEntry
      ? void navigate(RECEIVED_PROPOSALS_PATH, {
          replace: true,
          state: { back: "home" },
        })
      : void navigate(-1);

  async function accept(proposal: MatchProposal) {
    setBusy(true);
    setActionError(null);
    try {
      const { matchId } = await acceptProposal(proposal.id);
      const state: SocialToastState = { toast: ACCEPTED_TOAST };
      void navigate(matchProgressPath(matchId), { replace: true, state });
    } catch (error) {
      setBusy(false);
      setActionError(respondErrorMessage(error));
      reload();
    }
  }

  async function reject(proposal: MatchProposal) {
    setBusy(true);
    setActionError(null);
    try {
      await rejectProposal(proposal.id);
      const state: RejectedProposalRouteState = {
        rejectedProposalId: proposal.id,
        back: replacedParentBack(parentBack, isFirstEntry),
      };
      void navigate(RECEIVED_PROPOSALS_PATH, { replace: true, state });
    } catch (error) {
      setBusy(false);
      setActionError(respondErrorMessage(error));
      reload();
    }
  }

  const proposal = resource.status === "ready" ? resource.data : null;
  const closesAt =
    proposal?.status === "PENDING" ? proposalClosesAt(proposal) : null;
  const [, setDeadlineTick] = useState(0);

  // 열어 둔 사이에 응답 기한이 지나면 다시 그려서 [수락하기]·[거절하기]를 끕니다.
  useEffect(() => {
    if (!closesAt) return;
    const wait = new Date(closesAt).getTime() - Date.now();
    if (wait <= 0 || wait > MAX_TIMER_MS) return;
    const id = window.setTimeout(
      () => setDeadlineTick((tick) => tick + 1),
      wait + 500,
    );
    return () => window.clearTimeout(id);
  }, [closesAt]);

  if (!proposal) {
    return (
      <PageLayout
        header={<Header variant="subpage" title="매치 상세" onBack={goBack} />}
      >
        <div className="py-inset-large">
          {resource.status === "loading" && <StatusMessage kind="loading" />}
          {resource.status === "error" && (
            <StatusMessage
              kind="error"
              message={`제안을 불러오지 못했어요. ${resource.message}`}
              onRetry={reload}
            />
          )}
          {resource.status === "ready" && (
            <StatusMessage
              kind="error"
              message="제안을 찾지 못했어요. 목록에서 지웠거나 기간이 지난 제안일 수 있어요."
            />
          )}
        </div>
      </PageLayout>
    );
  }

  const response = responseState(proposal);
  const host = proposal.participants.find(
    (participant) => participant.userId === proposal.counterpartId,
  );

  return (
    <PageLayout>
      <div className="relative -mx-unit-16 h-[280px] overflow-hidden">
        <img
          src={courtPlaceholder}
          alt=""
          className="absolute inset-0 block size-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[140px] bg-linear-to-b from-layer-overlay to-transparent"
        />
        <div className="absolute inset-x-0 top-0">
          <Header
            variant="subpage"
            title="매치 상세"
            tone="inverse"
            onBack={goBack}
          />
        </div>
      </div>

      <div className="flex flex-col gap-extra-large pt-inset-large-plus">
        <section aria-label="매치 정보" className="flex flex-col gap-medium">
          <div className="flex flex-wrap gap-micro">
            <Badge variant="brand">{recruitBadgeLabel(proposal)}</Badge>
            {proposal.matchType === "RANKING" && (
              <Badge variant="blue">랭킹</Badge>
            )}
          </div>
          <div className="flex flex-col gap-small">
            <h2 className="typography-heading-bold m-0 flex flex-col break-keep text-fg-neutral-default">
              <span>{formatMatchDateTime(proposal.startsAt)}</span>
              <span>{proposal.courtName}</span>
            </h2>
            <p className="typography-label-r-medium m-0 break-keep text-fg-neutral-secondary">
              {courtAddressLabel(proposal)}
              {proposal.courtNote ? ` ${proposal.courtNote}` : ""}
            </p>
            <p className="typography-label-r-medium m-0 flex items-center gap-medium text-fg-neutral-secondary">
              {proposalRequirements(proposal).map((item, index) => (
                <span key={item} className="flex items-center gap-medium">
                  {index > 0 && <Divider orientation="vertical" length={16} />}
                  {item}
                </span>
              ))}
            </p>
            <p className="typography-label-r-medium m-0 flex items-center gap-small rounded-sm bg-neutral-weak p-inset-small text-fg-neutral-secondary">
              <img src={clockIcon} alt="" className="block shrink-0" />
              {compactDateTime(proposalClosesAt(proposal))} 모집 마감
            </p>
          </div>
        </section>

        <section
          aria-labelledby="participants-title"
          className="flex flex-col gap-medium"
        >
          <div className="flex items-center justify-between">
            <h2
              id="participants-title"
              className="typography-headline-bold m-0 text-fg-neutral-default"
            >
              참가자 정보
            </h2>
            <span className="typography-label-r-medium flex items-center gap-micro text-fg-neutral-subtle">
              <img src={participantIcon} alt="" className="block shrink-0" />
              <span>
                <span className="sr-only">참가 인원 </span>
                {proposal.activeCount}/{proposal.capacity}
              </span>
            </span>
          </div>
          <div
            {...participantDrag}
            className="-mx-unit-16 flex gap-small overflow-x-auto px-unit-16 [scrollbar-width:none]"
          >
            {proposal.participants.map((participant) => (
              <RecommendedPlayerCard
                key={participant.userId}
                nickname={participant.nickname}
                badge={
                  participant.isHost
                    ? "호스트"
                    : participant.monthRank
                      ? `${participant.monthRank}위`
                      : undefined
                }
                badgeVariant="blue"
                career={formatCareer(participant.tennisStartedOn)}
                ntrp={formatNtrp(participant.ntrp)}
                to={playerProfilePath(participant.userId)}
                className="w-[152px] shrink-0"
              />
            ))}
          </div>
        </section>

        {proposal.status === "ACCEPTED" && proposal.matchId && (
          <Link
            to={matchProgressPath(proposal.matchId)}
            className="typography-label-r-medium text-fg-accent-default"
          >
            매치 진행 상황 보기
          </Link>
        )}
      </div>

      <div aria-hidden="true" style={{ height: sheetHeight + 20 }} />

      <ProposalSheet
        expanded={expanded}
        onToggle={() => setExpanded((current) => !current)}
        onHeightChange={onSheetHeightChange}
        nickname={proposal.counterpartNickname}
        isHost={host?.isHost ?? true}
        careerNtrp={careerNtrpLabel(
          proposal.counterpartTennisStartedOn,
          proposal.counterpartNtrp,
        )}
        genderAge={genderAgeLabel(
          proposal.counterpartGender,
          proposal.counterpartAgeGroup,
        )}
        message={proposal.message}
        notice={response.notice}
        error={actionError}
        canAccept={response.canAccept}
        canReject={response.canReject}
        busy={busy}
        onAccept={() => void accept(proposal)}
        onReject={() => void reject(proposal)}
      />
    </PageLayout>
  );
}

/** RPC 오류 코드를 사람이 읽는 문구로 바꿉니다. */
function respondErrorMessage(error: unknown) {
  if (hasRpcErrorCode(error, RPC_ERROR.MATCH_FULL)) {
    return "정원이 다 차서 수락할 수 없어요.";
  }
  if (hasRpcErrorCode(error, RPC_ERROR.DEADLINE_PASSED)) {
    return "응답 기한이 지나 수락하거나 거절할 수 없어요.";
  }
  if (hasRpcErrorCode(error, RPC_ERROR.INVALID_STATE)) {
    return "이미 응답했거나 모집이 끝난 제안이에요.";
  }
  return errorMessage(error);
}
