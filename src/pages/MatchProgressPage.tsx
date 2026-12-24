import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router";
import { cancelMatchApplication, getMyMatchStatus } from "@/apis/matches";
import type { MyMatch } from "@/apis/matches.types";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { AlertBadge } from "@/components/common/AlertBadge";
import { CanceledByHostCard } from "@/components/match-status/CanceledByHostCard";
import { MatchSummaryBox } from "@/components/match-status/MatchSummaryBox";
import { ProgressSteps } from "@/components/match-status/ProgressSteps";
import { RouteMapCard } from "@/components/match-status/RouteMapCard";
import { StatusHeading } from "@/components/match-status/StatusHeading";
import { SupportCard } from "@/components/match-status/SupportCard";
import { UnderfilledNotice } from "@/components/match-status/UnderfilledNotice";
import { ActionButton } from "@/design-system/ActionButton";
import { Badge } from "@/design-system/Badge";
import { Dialog } from "@/design-system/Dialog";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { TextButton } from "@/design-system/TextButton";
import {
  matchManagePath,
  matchStatusToast,
  resultInputPath,
} from "@/features/match/paths";
import {
  canCancelParticipation,
  cancelApplicationCopy,
  cancelApplicationLabel,
  confirmedTitle,
  courtMapUrl,
  endedApplicationLabel,
  endedProgressCopy,
  hostCanceledDescription,
  formatStepTime,
  progressView,
  underfilledGuestNotice,
} from "@/features/match/status";
import { guestCancelReasonText } from "@/features/match-manage/cancel";
import { courtTitle } from "@/features/match-manage/format";
import { errorMessage } from "@/features/player/format";
import {
  MATCH_STATUS_PATH,
  playerProfilePath,
  readSocialToast,
} from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";

/** 고객센터 채널이 없어 [문의하기]는 안내 토스트만 띄웁니다. */
const SUPPORT_TOAST = "고객센터 문의는 베타 안내 채널로 보내주세요";

// 내 신청 현황: 수락 대기(MCH-03-01), 참가 확정(MCH-03-05), 호스트가 취소함(MCH-04-05),
// 그리고 거절·만료·내가 취소한 신청. 내가 연 매치면 신청자 관리 화면으로 보냅니다.
export default function MatchProgressPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { matchId = "" } = useParams();
  const [resource, reload] = useAsyncResource(matchId || null, () =>
    getMyMatchStatus(matchId),
  );
  const [cancelOpen, setCancelOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  // 받은 제안을 수락하고 들어오면 "제안을 수락했어요" 토스트를 띄웁니다.
  const [toast, setToast] = useState<PageToastState>(() =>
    readSocialToast(location.state),
  );
  const hasRouteToast = readSocialToast(location.state) !== null;

  useEffect(() => {
    // 새로고침이나 뒤로 가기로 같은 토스트가 다시 뜨지 않게 경로 상태를 비웁니다.
    if (hasRouteToast) void navigate(".", { replace: true, state: null });
  }, [hasRouteToast, navigate]);

  const match = resource.status === "ready" ? resource.data : null;
  if (match?.isHost) return <Navigate to={matchManagePath(match.id)} replace />;

  async function cancelParticipation(target: MyMatch) {
    const copy = cancelApplicationCopy(target.mySource);
    setBusy(true);
    try {
      await cancelMatchApplication(target.id);
      void navigate(MATCH_STATUS_PATH, {
        replace: true,
        state: matchStatusToast(copy.done),
      });
    } catch (error) {
      setBusy(false);
      setCancelOpen(false);
      setToast({ message: errorMessage(error), error: true });
      reload();
    }
  }

  const copy = match ? cancelApplicationCopy(match.mySource) : null;

  return (
    <PageLayout
      header={
        <Header
          variant="subpage"
          title="현황"
          onBack={() =>
            location.key === "default"
              ? void navigate(MATCH_STATUS_PATH, { replace: true })
              : void navigate(-1)
          }
        />
      }
    >
      <div className="flex flex-col gap-extra-large pt-inset-large pb-inset-extra-large">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`신청 현황을 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}
        {resource.status === "ready" && !match && (
          <StatusMessage
            kind="error"
            message="신청 기록을 찾지 못했어요. 끝난 신청은 7일 뒤 사라져요."
          />
        )}
        {match && (
          <ProgressContent
            match={match}
            busy={busy}
            onCancel={() => setCancelOpen(true)}
            onContact={() => setToast({ message: SUPPORT_TOAST })}
          />
        )}
      </div>

      <Dialog
        open={cancelOpen}
        title={copy?.title ?? ""}
        description={copy?.description}
        confirmLabel="취소하기"
        cancelLabel="돌아가기"
        confirmDisabled={busy}
        onConfirm={() => {
          if (match) void cancelParticipation(match);
        }}
        onCancel={() => {
          if (!busy) setCancelOpen(false);
        }}
      />
      <PageToast toast={toast} onDismiss={() => setToast(null)} bottom="page" />
    </PageLayout>
  );
}

type ProgressContentProps = {
  match: MyMatch;
  busy: boolean;
  onCancel: () => void;
  onContact: () => void;
};

function ProgressContent({
  match,
  busy,
  onCancel,
  onContact,
}: ProgressContentProps) {
  const navigate = useNavigate();
  const view = progressView(match);
  const notice = underfilledGuestNotice(match);
  const summary = (
    <div className="flex flex-col gap-medium">
      <MatchSummaryBox match={match} />
      {canCancelParticipation(match) && (
        <TextButton
          label={cancelApplicationLabel(match.mySource)}
          disabled={busy}
          onClick={onCancel}
          className="self-end text-fg-accent-assistive!"
        />
      )}
    </div>
  );

  if (view === "HOST_CANCELED") {
    return (
      <>
        <StatusHeading
          badge={<AlertBadge>취소된 매치</AlertBadge>}
          title="호스트가 매치를 취소했어요."
          description={hostCanceledDescription(match)}
        />
        <CanceledByHostCard
          hostNickname={match.hostNickname}
          hostPath={playerProfilePath(match.hostId)}
          reason={guestCancelReasonText(
            match.cancelReason,
            match.cancelReasonDetail,
          )}
        />
        <MatchSummaryBox match={match} />
      </>
    );
  }

  if (view === "WAITING") {
    return (
      <>
        <StatusHeading
          badge={<Badge variant="neutral">수락 대기</Badge>}
          title="호스트 답변을 기다리는 중"
          description="24시간 내로 답변이 올 거예요"
        />
        <ProgressSteps appliedLabel={formatStepTime(match.statusChangedAt)} />
        {summary}
      </>
    );
  }

  if (view === "CONFIRMED") {
    return (
      <>
        <StatusHeading
          badge={<Badge variant="blue-inverse">참가확정</Badge>}
          title={confirmedTitle(match.startsAt)}
          description="시간에 맞춰 매치 장소에 도착해주세요"
        />
        {notice && (
          <UnderfilledNotice
            title={notice.title}
            description={notice.description}
          />
        )}
        <RouteMapCard
          courtName={courtTitle(match)}
          courtAddress={match.courtAddress}
          mapUrl={courtMapUrl(match)}
        />
        {summary}
        <SupportCard onContact={onContact} />
      </>
    );
  }

  if (view === "FINISHED") {
    return (
      <>
        <StatusHeading
          badge={<Badge variant="neutral">종료</Badge>}
          title="매치가 끝났어요"
          description={
            match.matchType === "RALLY"
              ? "함께 쳐서 즐거우셨길 바라요"
              : "경기 결과를 기록하고 확인해 보세요"
          }
        />
        <MatchSummaryBox match={match} />
        {match.matchType !== "RALLY" && (
          <ActionButton
            size="M"
            fullWidth
            onClick={() => void navigate(resultInputPath(match.id))}
          >
            결과 기록하기
          </ActionButton>
        )}
      </>
    );
  }

  const ended = endedProgressCopy(match);
  return (
    <>
      <StatusHeading
        badge={<Badge variant="neutral">{endedApplicationLabel(match)}</Badge>}
        title={ended.title}
        description={ended.description}
      />
      <MatchSummaryBox match={match} />
    </>
  );
}
