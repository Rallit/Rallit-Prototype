import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { getMatchCard, listMatchPlayers } from "@/apis/matches";
import {
  getMatchResult,
  previewResultPoints,
  submitMatchResult,
} from "@/apis/matchResults";
import { RPC_ERROR, hasRpcErrorCode } from "@/apis/rpcErrors";
import { GuideNote } from "@/components/common/GuideNote";
import { StatusMessage } from "@/components/common/StatusMessage";
import { MatchInfoCard } from "@/components/match/MatchInfoCard";
import { PointPreviewBox } from "@/components/match/PointPreviewBox";
import { ResultStateCard } from "@/components/match/ResultStateCard";
import { SetScoreStepper } from "@/components/match/SetScoreStepper";
import { BottomCTA } from "@/design-system/BottomCTA";
import { Checkbox } from "@/design-system/Checkbox";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { SelectionChip } from "@/design-system/SelectionChip";
import { TextButton } from "@/design-system/TextButton";
import { matchStatusToast, resultConfirmPath } from "@/features/match/paths";
import {
  MAX_SETS,
  checkSets,
  emptySet,
  gamesOf,
  inputDeadline,
  previewCopy,
  resultBlock,
  type ResultBlock,
  type SetScore,
} from "@/features/match/result";
import { errorMessage, formatDeadline, isPast } from "@/features/player/format";
import { MATCH_STATUS_PATH } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

async function loadInput(matchId: string) {
  const [match, players, result] = await Promise.all([
    getMatchCard(matchId),
    listMatchPlayers(matchId),
    getMatchResult(matchId),
  ]);
  return { match, players, result };
}

type RetiredWinner = "ME" | "OPPONENT";

/** 지금 결과를 입력할 수 없으면 그 이유와 갈 곳. 입력할 수 있으면 null입니다. */
function inputBlock(
  { match, players, result }: Awaited<ReturnType<typeof loadInput>>,
  isPlayer: boolean,
): ResultBlock | null {
  if (!match) return { title: "매치를 찾지 못했어요" };
  if (match.matchType !== "RANKING") {
    return {
      title: "결과 입력은 랭킹 매치에서만 해요",
      description: "일반·랠리 매치는 경기가 끝나면 참여 기록만 남아요.",
    };
  }
  if (!isPlayer) return { title: "이 경기의 참가자만 결과를 입력할 수 있어요" };
  if (result) return resultBlock(result, "INPUT");
  if (!isPast(match.endsAt)) {
    return {
      title: "경기가 끝난 뒤에 결과를 입력할 수 있어요",
      description: "경기가 끝나면 3일 안에 입력해 주세요.",
    };
  }
  const deadline = inputDeadline(match.endsAt);
  if (isPast(deadline)) {
    return {
      title: "입력 기한이 지났어요",
      description: `경기 후 3일(${formatDeadline(deadline)})까지 입력할 수 있어요.`,
    };
  }
  if (players.length < match.capacity) {
    return { title: "참가자가 모두 확정된 경기만 결과를 입력할 수 있어요" };
  }
  return null;
}

// 결과 입력: 매치 카드, 경기 방식(복식이면 같은 팀 고르기), 세트별 게임 스코어, 받을 포인트 미리보기,
// 기권·중단 체크, [확인 요청 보내기]. 보내면 상대에게 확인 요청이 가고 매치 현황으로 돌아갑니다.
export default function ResultInputPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { matchId = "" } = useParams();
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(matchId || null, () =>
    loadInput(matchId),
  );
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const [sets, setSets] = useState<SetScore[]>([emptySet()]);
  const [isRetired, setIsRetired] = useState(false);
  const [retiredWinner, setRetiredWinner] = useState<RetiredWinner | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const data = resource.status === "ready" ? resource.data : null;
  const match = data?.match ?? null;
  const players = data?.players ?? [];
  const me = players.find((player) => player.userId === userId) ?? null;
  const others = players.filter((player) => player.userId !== userId);
  const doubles =
    match?.format === "DOUBLES" || match?.format === "MIXED_DOUBLES";
  const partner = doubles
    ? (others.find((player) => player.userId === partnerId) ?? null)
    : null;
  const opponents = doubles
    ? partner
      ? others.filter((player) => player.userId !== partner.userId)
      : []
    : others;
  const opponentNames = opponents.map((player) => player.nickname).join("·");
  const leftLabel = partner ? `나·${partner.nickname}` : "나";

  const check = checkSets(sets, isRetired);
  const myTeamWon = isRetired
    ? retiredWinner === null
      ? null
      : retiredWinner === "ME"
    : check.winner === null
      ? null
      : check.winner === "LEFT";
  const teamReady = !doubles || partner !== null;
  const ready = teamReady && check.problem === null && myTeamWon !== null;
  const touched = sets.some((set) => set.left > 0 || set.right > 0);

  // 상대가 먼저 입력했으면 결과 확인 화면으로 보냅니다.
  const redirectToConfirm =
    data?.result?.myTeam === "B" &&
    data.result.status === "PENDING_CONFIRMATION";
  useEffect(() => {
    if (redirectToConfirm) {
      void navigate(resultConfirmPath(matchId), { replace: true });
    }
  }, [redirectToConfirm, matchId, navigate]);

  const previewKey =
    ready && match
      ? `${match.id}:${myTeamWon}:${isRetired}:${partner?.userId ?? ""}`
      : null;
  const [preview] = useAsyncResource(previewKey, () =>
    previewResultPoints({
      matchId,
      myTeamWon: myTeamWon === true,
      isRetired,
      partnerId: partner?.userId,
    }),
  );

  const block = data ? inputBlock(data, me !== null) : null;
  const canInput = data !== null && match !== null && block === null;

  function updateSet(index: number, value: SetScore) {
    setSets((current) =>
      current.map((set, setIndex) => (setIndex === index ? value : set)),
    );
  }

  async function submit() {
    if (!ready || myTeamWon === null) return;
    setBusy(true);
    setActionError(null);
    try {
      await submitMatchResult({
        matchId,
        myTeamGames: gamesOf(sets, "left"),
        opponentGames: gamesOf(sets, "right"),
        isRetired,
        retiredMyTeamWon: isRetired ? myTeamWon : undefined,
        partnerId: partner?.userId,
      });
      void navigate(MATCH_STATUS_PATH, {
        replace: true,
        state: matchStatusToast("확인 요청을 보냈어요"),
      });
    } catch (error) {
      setBusy(false);
      if (hasRpcErrorCode(error, RPC_ERROR.RESULT_ALREADY_SUBMITTED)) {
        reload();
        return;
      }
      setActionError(errorMessage(error));
    }
  }

  return (
    <PageLayout
      header={
        <Header
          variant="subpage"
          title="결과 입력"
          tone="strong"
          onBack={() =>
            location.key === "default"
              ? void navigate(MATCH_STATUS_PATH)
              : void navigate(-1)
          }
        />
      }
      footer={
        canInput ? (
          <div className="py-inset-medium">
            {actionError && (
              <div className="mx-inset-large mb-inset-small">
                <GuideNote tone="error">{actionError}</GuideNote>
              </div>
            )}
            <BottomCTA
              primaryAction={{
                children: busy ? "보내는 중" : "확인 요청 보내기",
                disabled: !ready || busy,
                onClick: () => void submit(),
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
            message={`경기 정보를 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}

        {match && <MatchInfoCard match={match} />}

        {block && !redirectToConfirm && (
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

        {canInput && match && (
          <>
            <section className="flex flex-col gap-medium">
              <h2 className="typography-label-l-medium m-0 text-fg-neutral-secondary">
                경기 방식
              </h2>
              <div className="flex gap-small">
                <SelectionChip
                  label="단식"
                  selected={!doubles}
                  disabled={doubles}
                />
                <SelectionChip
                  label="복식"
                  selected={doubles}
                  disabled={!doubles}
                />
              </div>
            </section>

            {doubles && (
              <section className="flex flex-col gap-medium">
                <div className="flex flex-col gap-unit-4">
                  <h2 className="typography-label-l-medium m-0 text-fg-neutral-secondary">
                    같은 팀이었던 플레이어
                  </h2>
                  <p className="typography-caption-r-regular m-0 text-fg-neutral-tertiary">
                    나머지 두 사람이 상대 팀이 돼요
                  </p>
                </div>
                <div className="flex flex-wrap gap-small">
                  {others.map((player) => (
                    <SelectionChip
                      key={player.userId}
                      label={player.nickname}
                      selected={partnerId === player.userId}
                      onClick={() => setPartnerId(player.userId)}
                    />
                  ))}
                </div>
              </section>
            )}

            {teamReady && (
              <>
                {sets.map((set, index) => (
                  <section key={index} className="flex flex-col gap-medium">
                    <div className="flex items-center justify-between">
                      <h2 className="typography-label-l-medium m-0 text-fg-neutral-secondary">
                        {index + 1}세트 게임 스코어
                      </h2>
                      {index === 0 && sets.length < MAX_SETS && (
                        <TextButton
                          label="+ 세트 추가"
                          className="h-auto"
                          onClick={() =>
                            setSets((current) => [...current, emptySet()])
                          }
                        />
                      )}
                      {index > 0 && (
                        <TextButton
                          label="세트 빼기"
                          className="h-auto"
                          onClick={() =>
                            setSets((current) =>
                              current.filter(
                                (_, setIndex) => setIndex !== index,
                              ),
                            )
                          }
                        />
                      )}
                    </div>
                    <SetScoreStepper
                      setLabel={`${index + 1}세트`}
                      leftLabel={leftLabel}
                      rightLabel={opponentNames}
                      value={set}
                      onChange={(value) => updateSet(index, value)}
                    />
                  </section>
                ))}

                {touched && check.problem && (
                  <GuideNote tone="error">{check.problem}</GuideNote>
                )}

                {myTeamWon !== null && preview.status === "ready" && (
                  <PointPreviewBox
                    won={myTeamWon}
                    text={previewCopy(preview.data)}
                  />
                )}

                <div className="flex flex-col gap-medium">
                  <label className="flex cursor-pointer items-center gap-micro">
                    <Checkbox
                      checked={isRetired}
                      onChange={(event) => {
                        setIsRetired(event.target.checked);
                        setRetiredWinner(null);
                      }}
                    />
                    <span className="typography-body-medium text-fg-neutral-default">
                      기권하거나 중단된 경기예요
                    </span>
                  </label>
                  {isRetired && (
                    <div className="flex flex-col gap-small">
                      <span className="typography-label-r-medium text-fg-neutral-secondary">
                        이긴 쪽을 골라 주세요
                      </span>
                      <div className="flex gap-small">
                        <SelectionChip
                          label={partner ? "우리 팀" : "나"}
                          selected={retiredWinner === "ME"}
                          onClick={() => setRetiredWinner("ME")}
                        />
                        <SelectionChip
                          label={opponentNames}
                          selected={retiredWinner === "OPPONENT"}
                          onClick={() => setRetiredWinner("OPPONENT")}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <GuideNote>
                  {opponentNames}님에게 확인 요청이 가요. 랭킹에 반영되고,
                  48시간 안에 응답이 없으면 자동으로 확인돼요.
                </GuideNote>
              </>
            )}
          </>
        )}
      </div>
    </PageLayout>
  );
}
