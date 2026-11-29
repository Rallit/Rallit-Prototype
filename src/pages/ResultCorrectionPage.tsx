import { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { getMatchCard } from "@/apis/matches";
import { getMatchResult, respondToCorrection } from "@/apis/matchResults";
import { GuideNote } from "@/components/common/GuideNote";
import { StatusMessage } from "@/components/common/StatusMessage";
import { MatchInfoCard } from "@/components/match/MatchInfoCard";
import { ResultDeadline } from "@/components/match/ResultDeadline";
import { ResultStateCard } from "@/components/match/ResultStateCard";
import { ScoreBoard } from "@/components/match/ScoreBoard";
import { BottomCTA } from "@/design-system/BottomCTA";
import { Dialog } from "@/design-system/Dialog";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { matchStatusToast, rankingChangePath } from "@/features/match/paths";
import {
  noResultBlock,
  resultBlock,
  scoreText,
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

async function loadCorrection(matchId: string) {
  const [match, result] = await Promise.all([
    getMatchCard(matchId),
    getMatchResult(matchId),
  ]);
  return { match, result };
}

const ADMIN_REVIEW_TOAST = "운영진이 확인한 뒤 결과를 반영해요";

// 결과 수정 요청 받음(결과를 입력한 사람): 남은 시간, 처음 입력한 결과, 수정된 스코어판, 경기 정보, 안내,
// [동의하지 않아요] / [동의]. 동의하면 랭킹 변화로, 동의하지 않으면 운영진 확인 안내와 함께 매치 현황으로 갑니다.
export default function ResultCorrectionPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { matchId = "" } = useParams();
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(matchId || null, () =>
    loadCorrection(matchId),
  );
  const [busy, setBusy] = useState(false);
  const [askDisagree, setAskDisagree] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const data = resource.status === "ready" ? resource.data : null;
  const result = data?.result ?? null;
  const dispute = result?.dispute ?? null;
  const block = data
    ? result
      ? resultBlock(result, "CORRECTION")
      : noResultBlock(matchId)
    : null;
  const canRespond =
    data !== null && result !== null && dispute !== null && block === null;
  const raiserIndex =
    result && dispute ? result.teamB.indexOf(dispute.raisedBy) : -1;
  const raiser =
    result && raiserIndex >= 0
      ? result.teamBNicknames[raiserIndex]
      : (result?.teamBNicknames[0] ?? "상대");

  async function respond(agree: boolean) {
    if (!dispute) return;
    setBusy(true);
    setActionError(null);
    try {
      await respondToCorrection(dispute.id, agree);
      if (agree) {
        void navigate(rankingChangePath(matchId), { replace: true });
      } else {
        void navigate(MATCH_STATUS_PATH, {
          replace: true,
          state: matchStatusToast(ADMIN_REVIEW_TOAST),
        });
      }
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
        canRespond ? (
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
                children: "동의하지 않아요",
                disabled: busy,
                onClick: () => setAskDisagree(true),
              }}
              primaryAction={{
                children: busy ? "반영 중" : "동의",
                disabled: busy,
                onClick: () => void respond(true),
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
            message={`수정 요청을 불러오지 못했어요. ${resource.message}`}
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

        {canRespond && result && dispute && (
          <>
            {dispute.respondBy && (
              <ResultDeadline
                deadline={dispute.respondBy}
                action="응답해 주세요"
              />
            )}
            <div className="flex flex-col gap-micro">
              <h2 className="typography-heading-bold m-0 break-keep text-fg-neutral-default">
                {raiser}님이 결과 수정을 요청했어요
              </h2>
              <p className="typography-label-l-regular m-0 text-fg-neutral-tertiary">
                처음 입력한 결과는{" "}
                {scoreText(result.teamAGames, result.teamBGames)}였어요
              </p>
            </div>
            <ScoreBoard
              left={{
                name: teamName(result.teamA, result.teamANicknames, userId),
                games: dispute.teamAGames ?? result.teamAGames,
                won: (dispute.winnerTeam ?? result.winnerTeam) === "A",
              }}
              right={{
                name: teamName(result.teamB, result.teamBNicknames, userId),
                games: dispute.teamBGames ?? result.teamBGames,
                won: (dispute.winnerTeam ?? result.winnerTeam) === "B",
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
            {dispute.detail && (
              <section className="flex flex-col gap-micro">
                <h3 className="typography-label-r-medium m-0 text-fg-neutral-tertiary">
                  {raiser}님이 남긴 내용
                </h3>
                <p className="typography-body-regular m-0 break-keep text-fg-neutral-default">
                  {dispute.detail}
                </p>
              </section>
            )}
          </>
        )}

        {canRespond && data.match && (
          <section className="flex flex-col gap-medium">
            <h2 className="typography-headline-bold m-0 text-fg-neutral-default">
              경기 정보
            </h2>
            <MatchInfoCard match={data.match} />
          </section>
        )}

        {canRespond && (
          <GuideNote>
            동의하면 수정된 결과로 바로 랭킹에 반영돼요. 동의하지 않으면
            운영진이 확인해요.
          </GuideNote>
        )}
      </div>

      <Dialog
        open={askDisagree}
        title="수정 요청에 동의하지 않을까요?"
        description="운영진이 두 분의 내용을 확인한 뒤 결과를 반영해요. 그동안 랭킹 반영은 멈춰 있어요."
        confirmLabel="동의하지 않아요"
        cancelLabel="닫기"
        onCancel={() => setAskDisagree(false)}
        onConfirm={() => {
          setAskDisagree(false);
          void respond(false);
        }}
      />
    </PageLayout>
  );
}
