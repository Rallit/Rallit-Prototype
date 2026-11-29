import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { getMatchCard, listMyMatches } from "@/apis/matches";
import {
  acceptProposal,
  listMyProposals,
  rejectProposal,
} from "@/apis/proposals";
import { RPC_ERROR, hasRpcErrorCode } from "@/apis/rpcErrors";
import { InfoLine } from "@/components/common/InfoLine";
import { StatusMessage } from "@/components/common/StatusMessage";
import { MatchInfoCard } from "@/components/match/MatchInfoCard";
import { Badge } from "@/design-system/Badge";
import { BottomCTA } from "@/design-system/BottomCTA";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { Profile } from "@/design-system/Profile";
import {
  errorMessage,
  formatCareer,
  formatDday,
  formatDeadline,
  formatNtrp,
  isPast,
} from "@/features/player/format";
import {
  ACCEPTED_TOAST,
  MATCH_STATUS_PATH,
  PLAYER_SOCIAL_PATH,
  playerProfilePath,
  type SocialToastState,
} from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";

async function loadReceived(proposalId: string) {
  const proposals = await listMyProposals();
  const proposal =
    proposals.find(
      (item) => item.id === proposalId && item.direction === "RECEIVED",
    ) ?? null;
  if (!proposal) return { proposal, matchFull: false, overlapCount: 0 };

  const [myMatches, card] = await Promise.all([
    listMyMatches(),
    proposal.mode === "EXISTING_MATCH" && proposal.matchId
      ? getMatchCard(proposal.matchId)
      : null,
  ]);
  // 수락하면 자동으로 취소될 같은 시간대의 내 수락 대기 신청 수
  const overlapCount = myMatches.filter(
    (match) =>
      match.myStatus === "PENDING" &&
      match.id !== proposal.matchId &&
      match.startsAt < proposal.endsAt &&
      match.endsAt > proposal.startsAt,
  ).length;
  const matchFull = card ? card.activeCount >= card.capacity : false;
  return { proposal, matchFull, overlapCount };
}

// 받은 제안. 소셜 화면의 받은 제안 카드를 누르면 옵니다.
// 수락하면 호스트 재승인 없이 바로 입금 대기가 되고, 소셜 화면으로 돌아가 토스트를 띄웁니다.
export default function ReceivedProposalPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { proposalId = "" } = useParams();
  const [resource, reload] = useAsyncResource(proposalId || null, () =>
    loadReceived(proposalId),
  );
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const data = resource.status === "ready" ? resource.data : null;
  const proposal = data?.proposal ?? null;
  const expired =
    proposal !== null &&
    (proposal.status === "EXPIRED" ||
      (proposal.status === "PENDING" && isPast(proposal.respondBy)));
  const pending = proposal?.status === "PENDING" && !expired;
  const blockedReason = !proposal
    ? null
    : expired
      ? "응답 기한이 지난 제안이에요."
      : proposal.status === "ACCEPTED"
        ? "이미 수락한 제안이에요. 매치 현황에서 확인해 주세요."
        : proposal.status === "REJECTED"
          ? "거절한 제안이에요."
          : data?.matchFull
            ? "정원이 다 차서 수락할 수 없어요."
            : null;

  async function respond(accept: boolean) {
    if (!proposal) return;
    setBusy(true);
    setActionError(null);
    try {
      if (accept) {
        await acceptProposal(proposal.id);
      } else {
        await rejectProposal(proposal.id);
      }
      const state: SocialToastState = {
        toast: accept ? ACCEPTED_TOAST : { message: "제안을 거절했어요" },
      };
      void navigate(PLAYER_SOCIAL_PATH, { replace: true, state });
    } catch (error) {
      setBusy(false);
      setActionError(respondErrorMessage(error));
      reload();
    }
  }

  return (
    <PageLayout
      header={
        <Header
          variant="subpage"
          title="받은 제안"
          tone="strong"
          onBack={() =>
            location.key === "default"
              ? void navigate(PLAYER_SOCIAL_PATH)
              : void navigate(-1)
          }
        />
      }
      footer={
        proposal ? (
          <div className="py-inset-medium">
            {actionError && (
              <p
                role="alert"
                className="typography-caption-r-regular m-0 mx-inset-large mb-inset-small rounded-md bg-system-error px-inset-medium py-inset-small break-keep text-fg-system-error"
              >
                {actionError}
              </p>
            )}
            <BottomCTA
              layout="horizontal"
              secondaryAction={{
                variant: "tertiary",
                children: "거절",
                disabled: !pending || busy,
                onClick: () => void respond(false),
              }}
              primaryAction={{
                children: busy ? "처리 중" : "수락하기",
                disabled: !pending || busy || Boolean(data?.matchFull),
                onClick: () => void respond(true),
              }}
            />
          </div>
        ) : undefined
      }
    >
      {resource.status === "loading" && <StatusMessage kind="loading" />}
      {resource.status === "error" && (
        <div className="py-inset-large">
          <StatusMessage
            kind="error"
            message={`제안을 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        </div>
      )}
      {data && !proposal && (
        <div className="py-inset-large">
          <StatusMessage
            kind="error"
            message="제안을 찾지 못했어요. 이미 지웠거나 7일이 지난 제안일 수 있어요."
          />
        </div>
      )}

      {proposal && (
        <div className="flex flex-col gap-extra-large pt-inset-small pb-inset-extra-large">
          <div className="flex items-center gap-small">
            <Badge variant={pending ? "blue" : "neutral"}>
              {pending ? formatDday(proposal.respondBy) : "마감"}
            </Badge>
            <span className="typography-label-r-medium text-fg-neutral-secondary">
              {formatDeadline(proposal.respondBy)}까지 응답해 주세요
            </span>
          </div>

          <section className="flex items-center gap-large">
            <Profile size="M" />
            <div className="flex min-w-0 flex-1 flex-col gap-micro">
              <h2 className="typography-headline-bold m-0 break-keep text-fg-neutral-default">
                {proposal.counterpartNickname}님이 경기를 제안했어요
              </h2>
              <InfoLine
                items={[
                  `NTRP ${formatNtrp(proposal.counterpartNtrp)}`,
                  ...(proposal.counterpartMonthRank
                    ? [`랭킹 ${proposal.counterpartMonthRank}위`]
                    : []),
                  `구력 ${formatCareer(proposal.counterpartTennisStartedOn)}`,
                ]}
              />
            </div>
            <Link
              to={playerProfilePath(proposal.counterpartId)}
              className="typography-label-r-medium shrink-0 text-fg-neutral-tertiary"
            >
              프로필
            </Link>
          </section>

          {proposal.message && (
            <p className="typography-body-regular m-0 rounded-lg bg-neutral-weak p-inset-large break-keep text-fg-neutral-default">
              {proposal.message}
            </p>
          )}

          <section className="flex flex-col gap-medium">
            <h3 className="typography-headline-bold m-0 text-fg-neutral-default">
              제안한 경기
            </h3>
            <MatchInfoCard match={proposal} />
          </section>

          {blockedReason ? (
            <p
              role="status"
              className="typography-label-r-medium m-0 rounded-md bg-system-error p-inset-medium break-keep text-fg-system-error"
            >
              {blockedReason}
              {proposal.status === "ACCEPTED" && (
                <>
                  {" "}
                  <Link to={MATCH_STATUS_PATH} className="text-fg-system-error">
                    매치 현황 보기
                  </Link>
                </>
              )}
            </p>
          ) : (
            <p className="typography-caption-r-regular m-0 rounded-md bg-neutral-weak p-inset-medium break-keep text-fg-neutral-secondary">
              수락하면 호스트 재승인 없이 바로 입금 대기로 넘어가요.
              {data && data.overlapCount > 0
                ? ` 같은 시간대에 넣어 둔 다른 신청 ${data.overlapCount}건은 자동으로 취소돼요.`
                : ""}
            </p>
          )}
        </div>
      )}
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
  return errorMessage(error);
}
