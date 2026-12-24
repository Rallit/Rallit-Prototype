import { useState } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router";
import meatballIcon from "../../assets/icons/meatball.svg";
import { getMyMatchStatus } from "@/apis/matches";
import type { CancelReason, MyMatch } from "@/apis/matches.types";
import {
  cancelMatch,
  decideUnderfilledMatch,
  listMatchApplicants,
  respondToApplication,
  undoApplicationRejection,
} from "@/apis/matchManage";
import type { MatchApplicant } from "@/apis/matchManage.types";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { SnackBar, type SnackBarState } from "@/components/common/SnackBar";
import { StatusMessage } from "@/components/common/StatusMessage";
import { ApplicantCards } from "@/components/match-manage/ApplicantCards";
import { CancelMatchModal } from "@/components/match-manage/CancelMatchModal";
import { CancelReasonBox } from "@/components/match-manage/CancelReasonBox";
import { CourtInfoHeader } from "@/components/match-manage/CourtInfoHeader";
import { ParticipantList } from "@/components/match-manage/ParticipantList";
import { UnderfilledDecisionCard } from "@/components/match-manage/UnderfilledDecisionCard";
import { AlertBadge } from "@/components/common/AlertBadge";
import { Badge } from "@/design-system/Badge";
import { DropdownMenu } from "@/design-system/DropdownMenu";
import { GoalProgress } from "@/design-system/GoalProgress";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { matchDetailPath, matchProgressPath } from "@/features/match/paths";
import { isUnderfilled, matchStateLabels } from "@/features/match/status";
import {
  canCancelMatch,
  cancelReasonText,
} from "@/features/match-manage/cancel";
import {
  canceledAtLabel,
  courtTitle,
  matchScheduleLabel,
} from "@/features/match-manage/format";
import {
  availableUnderfilledOptions,
  underfilledDoneMessages,
  type UnderfilledChoice,
} from "@/features/match-manage/underfilled";
import { errorMessage } from "@/features/player/format";
import { MATCH_STATUS_PATH } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";

type ManageData = { match: MyMatch | null; applicants: MatchApplicant[] };

/** 내 기록을 먼저 불러와 답 없는 신청의 만료 정리가 끝난 뒤 신청자를 읽습니다. */
async function loadManage(matchId: string): Promise<ManageData> {
  const match = await getMyMatchStatus(matchId);
  if (!match?.isHost) return { match, applicants: [] };
  return { match, applicants: await listMatchApplicants(matchId) };
}

function StateBadge({ match }: { match: MyMatch }) {
  if (match.matchState === "CANCELED") {
    return <AlertBadge>취소된 매치</AlertBadge>;
  }
  if (isUnderfilled(match)) return <Badge variant="neutral">인원 미달</Badge>;
  if (match.matchState === "RECRUITING") {
    return <Badge variant="brand">모집중</Badge>;
  }
  if (match.matchState === "CONFIRMED") {
    return <Badge variant="blue-inverse">매치 확정</Badge>;
  }
  return <Badge variant="neutral">{matchStateLabels[match.matchState]}</Badge>;
}

// 내가 연 매치(MCH-02): 모집 현황, 새 신청 수락·거절(거절은 스낵바에서 되돌리기), 참가자,
// 인원 미달 후속 조치(MCH-02-06), 매치 취소(MCH-02-07)와 취소된 매치(MCH-02-08).
// 정원이 차면 자동으로 매치 확정(MCH-02-09)이라 새 신청 묶음을 숨깁니다. 취소는 확정된 뒤에도 시작 전까지 됩니다.
export default function MatchManagePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { matchId = "" } = useParams();
  const [resource, reload] = useAsyncResource(matchId || null, () =>
    loadManage(matchId),
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState<CancelReason | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [choice, setChoice] = useState<UnderfilledChoice>("EXTEND");
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<PageToastState>(null);
  const [snackBar, setSnackBar] = useState<SnackBarState>(null);
  // 수락·거절을 마친 신청(사용자 id → 그때의 상태 시각). 다시 불러오기 전에도 카드를 바로 빼서
  // 같은 신청을 두 번 누르지 않게 합니다. 거절을 되돌리면 시각이 바뀌어 다시 보입니다.
  const [handled, setHandled] = useState<ReadonlyMap<string, string>>(
    () => new Map(),
  );

  const data = resource.status === "ready" ? resource.data : null;
  const match = data?.match ?? null;
  if (match && !match.isHost) {
    return <Navigate to={matchProgressPath(match.id)} replace />;
  }

  const canceled = match?.matchState === "CANCELED";
  const recruiting = match?.matchState === "RECRUITING";
  const underfilled = match ? isUnderfilled(match) : false;
  const canCancel = match !== null && canCancelMatch(match);
  const applicants = data?.applicants ?? [];
  const pending = applicants.filter(
    (applicant) =>
      applicant.status === "PENDING" &&
      handled.get(applicant.userId) !== applicant.statusChangedAt,
  );
  const decisionOptions = match ? availableUnderfilledOptions(match) : [];
  const decision = decisionOptions.some((option) => option.value === choice)
    ? choice
    : "EXTEND";
  const participants = applicants.filter(
    (applicant) =>
      applicant.status === "CONFIRMED" ||
      applicant.status === "PAYMENT_PENDING",
  );

  // 매치가 확정되거나 취소되면 새 신청을 받지 않으므로 되돌리기도 숨깁니다.
  const visibleSnackBar = match === null || recruiting ? snackBar : null;

  function showError(error: unknown) {
    setToast({ message: errorMessage(error), error: true });
  }

  function markHandled(applicant: MatchApplicant) {
    setHandled((previous) =>
      new Map(previous).set(applicant.userId, applicant.statusChangedAt),
    );
  }

  async function accept(applicant: MatchApplicant) {
    setBusyUserId(applicant.userId);
    try {
      await respondToApplication(matchId, applicant.userId, true);
      markHandled(applicant);
      setToast({ message: `${applicant.nickname}님이 매치를 함께해요` });
    } catch (error) {
      showError(error);
    } finally {
      setBusyUserId(null);
      reload();
    }
  }

  async function undoReject(applicant: MatchApplicant) {
    setSnackBar(null);
    try {
      await undoApplicationRejection(matchId, applicant.userId);
    } catch (error) {
      showError(error);
    } finally {
      reload();
    }
  }

  async function reject(applicant: MatchApplicant) {
    setBusyUserId(applicant.userId);
    try {
      await respondToApplication(matchId, applicant.userId, false);
      markHandled(applicant);
      setSnackBar({
        message: `${applicant.nickname}님의 신청을 거절했어요`,
        actionLabel: "취소",
        onAction: () => void undoReject(applicant),
      });
    } catch (error) {
      showError(error);
    } finally {
      setBusyUserId(null);
      reload();
    }
  }

  function openCancel(reason: CancelReason | null) {
    setCancelReason(reason);
    setCancelError(null);
    setCancelOpen(true);
  }

  async function decide() {
    if (decision === "CANCEL") {
      openCancel("NOT_ENOUGH_PLAYERS");
      return;
    }
    setBusy(true);
    try {
      await decideUnderfilledMatch(matchId, decision);
      setToast({ message: underfilledDoneMessages[decision] });
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
      reload();
    }
  }

  async function submitCancel(reason: CancelReason, detail: string) {
    setBusy(true);
    setCancelError(null);
    try {
      await cancelMatch({ matchId, reason, detail });
      setCancelOpen(false);
      setSnackBar(null);
      setToast({ message: "매치를 취소했어요" });
    } catch (error) {
      // 모달이 화면을 덮고 있어 토스트 대신 모달 안에 보여 줍니다.
      setCancelError(errorMessage(error));
    } finally {
      setBusy(false);
      reload();
    }
  }

  return (
    <PageLayout
      header={
        <>
          <Header
            variant="subpage"
            title="내가 연 매치"
            onBack={() =>
              location.key === "default"
                ? void navigate(MATCH_STATUS_PATH, { replace: true })
                : void navigate(-1)
            }
            action={
              canCancel
                ? {
                    icon: meatballIcon,
                    label: "더보기",
                    onClick: () => setMenuOpen((open) => !open),
                  }
                : undefined
            }
          />
          <DropdownMenu
            open={menuOpen}
            label="매치 관리"
            items={[
              {
                label: "매치 취소하기",
                tone: "danger",
                onSelect: () => openCancel(null),
              },
            ]}
            onClose={() => setMenuOpen(false)}
            className="top-[56px] right-unit-24"
          />
        </>
      }
    >
      <div className="flex flex-col gap-extra-large pt-inset-medium pb-inset-extra-large">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`매치를 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}
        {resource.status === "ready" && !match && (
          <StatusMessage kind="error" message="매치를 찾지 못했어요." />
        )}

        {match && (
          <>
            <div className="flex flex-col gap-large">
              <CourtInfoHeader
                badge={<StateBadge match={match} />}
                title={courtTitle(match)}
                schedule={matchScheduleLabel(match)}
                detailPath={matchDetailPath(match.id)}
              />
              {!canceled && (
                <GoalProgress
                  current={match.confirmedCount}
                  goal={match.capacity}
                  tone={underfilled ? "danger" : "default"}
                />
              )}
            </div>

            {canceled && (
              <CancelReasonBox
                reason={cancelReasonText(
                  match.cancelReason,
                  match.cancelReasonDetail,
                )}
                canceledLabel={
                  match.canceledAt ? canceledAtLabel(match.canceledAt) : null
                }
              />
            )}

            {underfilled && (
              <UnderfilledDecisionCard
                options={decisionOptions}
                value={decision}
                onChange={setChoice}
                onDecide={() => void decide()}
                busy={busy}
              />
            )}

            {recruiting && (
              <ApplicantCards
                applicants={pending}
                busyUserId={busyUserId}
                onAccept={(applicant) => void accept(applicant)}
                onReject={(applicant) => void reject(applicant)}
              />
            )}

            <ParticipantList participants={participants} />
          </>
        )}
      </div>

      {cancelOpen && (
        <CancelMatchModal
          initialReason={cancelReason}
          busy={busy}
          error={cancelError}
          onClose={() => setCancelOpen(false)}
          onSubmit={(reason, detail) => void submitCancel(reason, detail)}
        />
      )}
      {/* 거절 스낵바는 X를 누르거나 다른 신청을 거절할 때까지 남고, 토스트는 그 위에 띄웁니다. */}
      <SnackBar
        snackBar={visibleSnackBar}
        onClose={() => setSnackBar(null)}
        bottom="page"
      />
      <PageToast
        toast={toast}
        onDismiss={() => setToast(null)}
        bottom={visibleSnackBar ? "tab" : "page"}
      />
    </PageLayout>
  );
}
