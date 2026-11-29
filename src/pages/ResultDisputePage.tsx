import { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { getMatchCard } from "@/apis/matches";
import type { MatchCard } from "@/apis/matches.types";
import { disputeMatchResult, getMatchResult } from "@/apis/matchResults";
import type {
  DisputeReason,
  MatchResultDetail,
  NotPlayedReason,
} from "@/apis/matchResults.types";
import { GuideNote } from "@/components/common/GuideNote";
import { StatusMessage } from "@/components/common/StatusMessage";
import { ResultStateCard } from "@/components/match/ResultStateCard";
import { ResultSummaryCard } from "@/components/match/ResultSummaryCard";
import { SetScoreStepper } from "@/components/match/SetScoreStepper";
import { BottomCTA } from "@/design-system/BottomCTA";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { SelectionChip } from "@/design-system/SelectionChip";
import { TextButton } from "@/design-system/TextButton";
import { TextInputField } from "@/design-system/TextInputField";
import { matchStatusToast, resultConfirmPath } from "@/features/match/paths";
import {
  DETAIL_MAX_LENGTH,
  MAX_SETS,
  checkSets,
  detailRequired,
  disputeNotice,
  disputeReasonOptions,
  disputeToast,
  emptySet,
  gamesOf,
  noResultBlock,
  notPlayedOptions,
  resultBlock,
  sameSets,
  scoreText,
  teamName,
  toSets,
  type SetScore,
} from "@/features/match/result";
import {
  errorMessage,
  matchFormatLabels,
  matchTypeLabels,
} from "@/features/player/format";
import { MATCH_STATUS_PATH } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

async function loadDispute(matchId: string) {
  const [match, result] = await Promise.all([
    getMatchCard(matchId),
    getMatchResult(matchId),
  ]);
  return { match, result };
}

type DisputeFormProps = {
  result: MatchResultDetail;
  match: MatchCard | null;
  myId: string;
};

// 이의 제기 화면의 입력 부분. 처음 스코어를 입력된 결과로 채우려고 결과를 받은 뒤에 그립니다.
function DisputeForm({ result, match, myId }: DisputeFormProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const original = toSets(result.teamAGames, result.teamBGames);
  const [reason, setReason] = useState<DisputeReason>("SCORE_MISMATCH");
  const [sets, setSets] = useState<SetScore[]>(original);
  const [notPlayed, setNotPlayed] = useState<NotPlayedReason | null>(null);
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const submitter = result.teamANicknames[0] ?? "상대";
  const leftName = teamName(result.teamA, result.teamANicknames, myId);
  const rightName = teamName(result.teamB, result.teamBNicknames, myId);
  const myLabel = result.teamB.length > 1 ? "우리 팀" : "나";
  const meta = [
    `${result.teamAGames.length}세트`,
    ...(match
      ? [matchFormatLabels[match.format], matchTypeLabels[match.matchType]]
      : []),
  ];
  const check = checkSets(sets, result.isRetired);
  const trimmed = detail.trim();
  const canSubmit =
    reason === "SCORE_MISMATCH"
      ? check.problem === null && !sameSets(sets, original)
      : reason === "NOT_PLAYED"
        ? notPlayed !== null && trimmed.length > 0
        : reason === "OTHER"
          ? trimmed.length > 0
          : true;

  function updateSet(index: number, value: SetScore) {
    setSets((current) =>
      current.map((set, setIndex) => (setIndex === index ? value : set)),
    );
  }

  async function submit() {
    setBusy(true);
    setActionError(null);
    try {
      await disputeMatchResult({
        resultId: result.resultId,
        reason,
        notPlayedReason:
          reason === "NOT_PLAYED" ? (notPlayed ?? undefined) : undefined,
        detail: trimmed || undefined,
        submitterTeamGames:
          reason === "SCORE_MISMATCH" ? gamesOf(sets, "left") : undefined,
        myTeamGames:
          reason === "SCORE_MISMATCH" ? gamesOf(sets, "right") : undefined,
      });
      void navigate(MATCH_STATUS_PATH, {
        replace: true,
        state: matchStatusToast(disputeToast(reason)),
      });
    } catch (error) {
      setBusy(false);
      setActionError(errorMessage(error));
    }
  }

  return (
    <PageLayout
      header={
        <Header
          variant="subpage"
          title="이의 제기"
          tone="strong"
          onBack={() =>
            location.key === "default"
              ? void navigate(resultConfirmPath(result.matchId))
              : void navigate(-1)
          }
        />
      }
      footer={
        <div className="py-inset-medium">
          {actionError && (
            <div className="mx-inset-large mb-inset-small">
              <GuideNote tone="error">{actionError}</GuideNote>
            </div>
          )}
          <BottomCTA
            primaryAction={{
              children: busy ? "보내는 중" : "이의 제기하기",
              disabled: !canSubmit || busy,
              onClick: () => void submit(),
            }}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-extra-large pt-inset-small pb-inset-extra-large">
        <ResultSummaryCard
          caption={`${submitter}님이 입력한 결과`}
          score={`${leftName} ${scoreText(result.teamAGames, result.teamBGames)} ${rightName}`}
          meta={meta}
        />

        <section className="flex flex-col gap-medium">
          <h2 className="typography-label-l-medium m-0 text-fg-neutral-secondary">
            어떤 부분이 다른가요?
          </h2>
          <div className="flex flex-wrap gap-small">
            {disputeReasonOptions.map((option) => (
              <SelectionChip
                key={option.value}
                label={option.label}
                selected={reason === option.value}
                onClick={() => setReason(option.value)}
              />
            ))}
          </div>
        </section>

        {reason === "SCORE_MISMATCH" && (
          <section className="flex flex-col gap-medium">
            <div className="flex items-center justify-between">
              <h2 className="typography-label-l-medium m-0 text-fg-neutral-secondary">
                실제 스코어
              </h2>
              {sets.length < MAX_SETS && (
                <TextButton
                  label="+ 세트 추가"
                  className="h-auto"
                  onClick={() => setSets((current) => [...current, emptySet()])}
                />
              )}
            </div>
            {sets.map((set, index) => (
              <div key={index} className="flex flex-col gap-small">
                {sets.length > 1 && (
                  <div className="flex items-center justify-between">
                    <span className="typography-label-r-medium text-fg-neutral-tertiary">
                      {index + 1}세트
                    </span>
                    {index > 0 && (
                      <TextButton
                        label="세트 빼기"
                        className="h-auto"
                        onClick={() =>
                          setSets((current) =>
                            current.filter((_, setIndex) => setIndex !== index),
                          )
                        }
                      />
                    )}
                  </div>
                )}
                <SetScoreStepper
                  setLabel={`${index + 1}세트 실제 스코어`}
                  leftLabel={submitter}
                  rightLabel={myLabel}
                  value={set}
                  onChange={(value) => updateSet(index, value)}
                />
              </div>
            ))}
            {check.problem ? (
              <GuideNote tone="error">{check.problem}</GuideNote>
            ) : (
              sameSets(sets, original) && (
                <p className="typography-caption-r-regular m-0 text-fg-neutral-tertiary">
                  입력된 스코어와 같아요. 실제 스코어로 고쳐 주세요
                </p>
              )
            )}
          </section>
        )}

        {reason === "WINNER_REVERSED" && (
          <section className="flex flex-col gap-medium">
            <h2 className="typography-label-l-medium m-0 text-fg-neutral-secondary">
              고친 결과
            </h2>
            <div className="flex flex-col gap-micro rounded-lg border border-solid border-stroke-neutral-default p-inset-large">
              <p className="typography-headline-bold m-0 break-keep text-fg-neutral-default">
                {leftName} {scoreText(result.teamBGames, result.teamAGames)}{" "}
                {rightName}
              </p>
              <p className="typography-caption-r-regular m-0 text-fg-neutral-tertiary">
                두 사람의 게임 수를 서로 바꿔서 보내요. 스코어도 다르면
                &apos;스코어가 달라요&apos;를 골라 주세요
              </p>
            </div>
          </section>
        )}

        {reason === "NOT_PLAYED" && (
          <section className="flex flex-col gap-medium">
            <h2 className="typography-label-l-medium m-0 text-fg-neutral-secondary">
              어떤 상황이었나요?
            </h2>
            <div className="flex flex-wrap gap-small">
              {notPlayedOptions.map((option) => (
                <SelectionChip
                  key={option.value}
                  label={option.label}
                  selected={notPlayed === option.value}
                  onClick={() => setNotPlayed(option.value)}
                />
              ))}
            </div>
          </section>
        )}

        <section className="flex flex-col gap-medium">
          <h2 className="typography-label-l-medium m-0 text-fg-neutral-secondary">
            자세한 내용 ({detailRequired(reason) ? "필수" : "선택"})
          </h2>
          <TextInputField
            aria-label={`자세한 내용 ${detailRequired(reason) ? "필수" : "선택"}`}
            value={detail}
            maxLength={DETAIL_MAX_LENGTH}
            placeholder={
              reason === "NOT_PLAYED"
                ? "예: 약속 시간에 30분 기다렸는데 오지 않았어요"
                : reason === "OTHER"
                  ? "어떤 점이 다른지 적어 주세요"
                  : `예: 제가 6게임, ${submitter}님이 4게임 땄어요`
            }
            onChange={(event) => setDetail(event.target.value)}
          />
        </section>

        <GuideNote>{disputeNotice(reason, submitter)}</GuideNote>
      </div>
    </PageLayout>
  );
}

// 이의 제기: 입력된 결과, 사유(스코어가 달라요·승패가 반대예요·경기를 하지 않았어요·기타)에 따라 바뀌는 입력,
// 안내, [이의 제기하기]. 보내면 매치 현황으로 돌아가 토스트를 띄웁니다.
export default function ResultDisputePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { matchId = "" } = useParams();
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(matchId || null, () =>
    loadDispute(matchId),
  );

  const data = resource.status === "ready" ? resource.data : null;
  const result = data?.result ?? null;
  const block = data
    ? result
      ? resultBlock(result, "CONFIRM")
      : noResultBlock(matchId)
    : null;

  if (data && result && block === null) {
    return <DisputeForm result={result} match={data.match} myId={userId} />;
  }

  return (
    <PageLayout
      header={
        <Header
          variant="subpage"
          title="이의 제기"
          tone="strong"
          onBack={() =>
            location.key === "default"
              ? void navigate(MATCH_STATUS_PATH)
              : void navigate(-1)
          }
        />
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
      </div>
    </PageLayout>
  );
}
