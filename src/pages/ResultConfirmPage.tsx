import { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { getMatchCard } from "@/apis/matches";
import {
  confirmMatchResult,
  getMatchResult,
  previewResultPoints,
} from "@/apis/matchResults";
import type { MatchResultDetail } from "@/apis/matchResults.types";
import { GuideNote } from "@/components/common/GuideNote";
import { StatusMessage } from "@/components/common/StatusMessage";
import { MatchInfoCard } from "@/components/match/MatchInfoCard";
import { ResultDeadline } from "@/components/match/ResultDeadline";
import { ResultStateCard } from "@/components/match/ResultStateCard";
import { ScoreBoard } from "@/components/match/ScoreBoard";
import { BottomCTA } from "@/design-system/BottomCTA";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { rankingChangePath, resultDisputePath } from "@/features/match/paths";
import {
  confirmCopy,
  noResultBlock,
  resultBlock,
  teamName,
} from "@/features/match/result";
import {
  errorMessage,
  matchFormatLabels,
  matchTypeLabels,
} from "@/features/player/format";
import { MATCH_STATUS_PATH } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

async function loadPreview(matchId: string, result: MatchResultDetail | null) {
  if (result?.myTeam !== "B" || result.status !== "PENDING_CONFIRMATION") {
    return null;
  }
  try {
    return await previewResultPoints({
      matchId,
      myTeamWon: result.winnerTeam === "B",
      isRetired: result.isRetired,
    });
  } catch {
    // 미리보기는 안내 문구에만 씁니다. 못 불러오면 일반 문구를 보여 줍니다.
    return null;
  }
}

async function loadConfirm(matchId: string) {
  const [match, result] = await Promise.all([
    getMatchCard(matchId),
    getMatchResult(matchId),
  ]);
  const preview = await loadPreview(matchId, result);
  return { match, result, preview };
}

// 결과 확인: 남은 시간과 기한, 상대가 입력한 스코어판, 경기 정보, 받을 포인트 안내, [이의 제기] / [확인].
// 확인하면 결과가 확정되고 랭킹 변화 화면으로 갑니다.
export default function ResultConfirmPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { matchId = "" } = useParams();
  const { authState } = useAuthContext();
  const user = authState.status === "authenticated" ? authState.user : null;
  const [resource, reload] = useAsyncResource(matchId || null, () =>
    loadConfirm(matchId),
  );
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const data = resource.status === "ready" ? resource.data : null;
  const result = data?.result ?? null;
  const block = data
    ? result
      ? resultBlock(result, "CONFIRM")
      : noResultBlock(matchId)
    : null;
  const canConfirm = data !== null && result !== null && block === null;
  const submitter = result?.teamANicknames[0] ?? "";

  async function confirm() {
    if (!result) return;
    setBusy(true);
    setActionError(null);
    try {
      await confirmMatchResult(result.resultId);
      void navigate(rankingChangePath(matchId), { replace: true });
    } catch (error) {
      setBusy(false);
      setActionError(errorMessage(error));
      reload();
    }
  }

  return (
    <PageLayout
      header={
        <Header
          variant="subpage"
          title="결과 확인"
          tone="strong"
          onBack={() =>
            location.key === "default"
              ? void navigate(MATCH_STATUS_PATH)
              : void navigate(-1)
          }
        />
      }
      footer={
        canConfirm ? (
          <div className="py-inset-medium">
            {actionError && (
              <div className="mx-inset-large mb-inset-small">
                <GuideNote tone="error">{actionError}</GuideNote>
              </div>
            )}
            <BottomCTA
              layout="horizontal"
              secondaryAction={{
                variant: "tertiary",
                children: "이의 제기",
                disabled: busy,
                onClick: () => void navigate(resultDisputePath(matchId)),
              }}
              primaryAction={{
                children: busy ? "확인 중" : "확인",
                disabled: busy,
                onClick: () => void confirm(),
              }}
            />
          </div>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-extra-large pt-inset-small pb-inset-extra-large">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`결과를 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}

        {block && (
          <ResultStateCard
            title={block.title}
            description={block.description}
            action={
              block.action
                ? {
                    label: block.action.label,
                    onClick: () =>
                      void navigate(block.action?.to ?? MATCH_STATUS_PATH),
                  }
                : undefined
            }
          />
        )}

        {canConfirm && result && (
          <>
            <ResultDeadline
              deadline={result.confirmBy}
              action="확인해 주세요"
            />
            <div className="flex flex-col gap-micro">
              <h2 className="typography-heading-bold m-0 break-keep text-fg-neutral-default">
                {submitter}님이 경기 결과를 입력했어요
              </h2>
              <p className="typography-label-l-regular m-0 text-fg-neutral-tertiary">
                결과가 맞는지 확인해 주세요
              </p>
            </div>
            <ScoreBoard
              left={{
                name: teamName(result.teamA, result.teamANicknames, user?.id),
                games: result.teamAGames,
                won: result.winnerTeam === "A",
              }}
              right={{
                name: teamName(result.teamB, result.teamBNicknames, user?.id),
                games: result.teamBGames,
                won: result.winnerTeam === "B",
              }}
              isRetired={result.isRetired}
              meta={
                data.match
                  ? [
                      matchFormatLabels[data.match.format],
                      matchTypeLabels[data.match.matchType],
                    ]
                  : []
              }
            />
          </>
        )}

        {canConfirm && data.match && (
          <section className="flex flex-col gap-medium">
            <h2 className="typography-headline-bold m-0 text-fg-neutral-default">
              경기 정보
            </h2>
            <MatchInfoCard match={data.match} />
          </section>
        )}

        {canConfirm && (
          <GuideNote>
            {confirmCopy(user?.nickname ?? "나", data.preview)}
          </GuideNote>
        )}
      </div>
    </PageLayout>
  );
}
