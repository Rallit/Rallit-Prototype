import { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import warningIcon from "../../assets/icons/toast-warning.svg";
import alertIcon from "../../assets/icons/toast-alert-round.svg";
import {
  applyFromMatchDetail,
  getMatchDetail,
  getMyParticipation,
  listMatchParticipants,
} from "@/apis/home";
import type {
  MatchDetail,
  MatchParticipant,
  MyParticipation,
} from "@/apis/home.types";
import { getPlayerProfile } from "@/apis/players";
import type { PlayerProfile } from "@/apis/players.types";
import { StatusMessage } from "@/components/common/StatusMessage";
import { ApplyBar } from "@/components/match-detail/ApplyBar";
import { ApplySheet } from "@/components/match-detail/ApplySheet";
import { CancelPolicy } from "@/components/match-detail/CancelPolicy";
import { CourtGuide } from "@/components/match-detail/CourtGuide";
import { CtaToast } from "@/components/match-detail/CtaToast";
import { MatchHero } from "@/components/match-detail/MatchHero";
import { MatchSummary } from "@/components/match-detail/MatchSummary";
import { ParticipantList } from "@/components/match-detail/ParticipantList";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { SERVICE_HOME_PATH } from "@/features/auth/paths";
import { kakaoMapUrl } from "@/features/home/labels";
import { applyState } from "@/features/match-detail/eligibility";
import {
  APPLIED_TOAST,
  applyButton,
  applyErrorMessage,
  blockedMessage,
} from "@/features/match-detail/policy";
import { matchManagePath, matchProgressPath } from "@/features/match/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

type DetailData = {
  match: MatchDetail;
  participants: MatchParticipant[];
  participation: MyParticipation | null;
  viewer: PlayerProfile | null;
} | null;

type DetailToast = { message: string; error?: boolean } | null;

async function loadDetail(
  matchId: string,
  userId: string,
): Promise<DetailData> {
  const match = await getMatchDetail(matchId);
  if (!match) return null;
  const [participants, participation, viewer] = await Promise.all([
    listMatchParticipants(match),
    getMyParticipation(matchId, userId),
    getPlayerProfile(userId),
  ]);
  return { match, participants, participation, viewer };
}

// HOME-02-01 매치 상세, HOME-02-02 참가 신청, HOME-02-05 신청 완료, HOME-02-06 신청 불가 화면입니다.
// 신청하면 수락 대기(PENDING)로 들어가고, 호스트가 수락하면 바로 참가가 확정됩니다(결제 없음).
export default function MatchDetailPage() {
  const { matchId = "" } = useParams();
  const navigate = useNavigate();
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(
    matchId && userId ? `${matchId}:${userId}` : null,
    () => loadDetail(matchId, userId),
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [justApplied, setJustApplied] = useState(false);
  const [toast, setToast] = useState<DetailToast>(null);

  const location = useLocation();
  // 주소로 바로 들어와 앞 기록이 없으면 홈으로 갑니다.
  const goBack = () =>
    location.key === "default"
      ? void navigate(SERVICE_HOME_PATH, { replace: true })
      : void navigate(-1);

  if (resource.status !== "ready" || resource.data === null) {
    return (
      <PageLayout
        header={<Header variant="subpage" title="매치 상세" onBack={goBack} />}
      >
        <div className="pt-inset-large">
          {resource.status === "loading" ? (
            <StatusMessage kind="loading" />
          ) : resource.status === "error" ? (
            <StatusMessage
              kind="error"
              message={resource.message}
              onRetry={reload}
            />
          ) : (
            <p className="typography-body-regular m-0 py-inset-extra-large text-center text-fg-neutral-tertiary">
              매치를 찾지 못했어요
            </p>
          )}
        </div>
      </PageLayout>
    );
  }

  const { match, participants, participation, viewer } = resource.data;
  const state = applyState(
    match,
    participation,
    participants,
    viewer?.gender ?? null,
    userId,
  );
  const button = applyButton(state, {
    justApplied,
    canceled: match.matchState === "CANCELED",
  });
  const blocked = justApplied ? null : blockedMessage(state);

  function onButtonClick() {
    if (button.kind === "apply") {
      setSheetOpen(true);
    } else if (button.kind === "link") {
      void navigate(
        state.kind === "HOST"
          ? matchManagePath(match.id)
          : matchProgressPath(match.id),
      );
    }
  }

  return (
    <PageLayout
      footer={
        <ApplyBar
          fee={match.feePerPerson}
          label={button.label}
          disabled={button.kind === "disabled"}
          onClick={onButtonClick}
        />
      }
    >
      <MatchHero onBack={goBack} />
      <div className="flex flex-col gap-extra-large pt-inset-large-plus pb-inset-extra-large">
        <MatchSummary match={match} />
        <ParticipantList
          participants={participants}
          capacity={match.capacity}
        />
        <CourtGuide mapUrl={kakaoMapUrl(match)} />
        <CancelPolicy />
      </div>
      {sheetOpen && (
        <ApplySheet
          match={match}
          onSubmit={() => applyFromMatchDetail(match.id)}
          onApplied={() => {
            setJustApplied(true);
            setToast({ message: APPLIED_TOAST });
            reload();
          }}
          onFailed={(error) => {
            setToast({ message: applyErrorMessage(error), error: true });
            reload();
          }}
          onClose={() => setSheetOpen(false)}
        />
      )}
      {blocked && !toast ? (
        <CtaToast message={blocked} icon={warningIcon} />
      ) : (
        <CtaToast
          message={toast?.message ?? null}
          icon={toast?.error ? alertIcon : undefined}
          onDismiss={() => setToast(null)}
        />
      )}
    </PageLayout>
  );
}
