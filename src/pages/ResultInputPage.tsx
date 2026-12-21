import { useEffect, useEffectEvent, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import {
  addMatchGame,
  deleteMatchGame,
  getMatchGames,
  setMatchForfeits,
  updateMatchGame,
} from "@/apis/matchResults";
import type { MatchGame, MatchGames } from "@/apis/matchResults.types";
import { RPC_ERROR, hasRpcErrorCode } from "@/apis/rpcErrors";
import { GuideNote } from "@/components/common/GuideNote";
import type { PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { ResultStateCard } from "@/components/match/ResultStateCard";
import { ForfeitSheet } from "@/components/match-result/ForfeitSheet";
import { GameRecordTitle } from "@/components/match-result/GameRecordTitle";
import { GameResultCard } from "@/components/match-result/GameResultCard";
import {
  GameSheet,
  type SheetOutcome,
} from "@/components/match-result/GameSheet";
import { PlayerResultList } from "@/components/match-result/PlayerResultList";
import { ResultToast } from "@/components/match-result/ResultToast";
import { ActionButton } from "@/design-system/ActionButton";
import { FilterChip } from "@/design-system/FilterChip";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { SummaryBox } from "@/design-system/SummaryBox";
import { TextButton } from "@/design-system/TextButton";
import {
  confirmCountdown,
  formatGameDate,
  formatGameTimeRange,
  myPointsCopy,
} from "@/features/match-result/format";
import {
  draftOf,
  emptyDraft,
  playerRecords,
  recordMode,
  type RecordMode,
} from "@/features/match-result/record";
import { errorMessage, matchFormatLabels } from "@/features/player/format";
import { MATCH_STATUS_PATH } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";

type Loaded =
  | { kind: "ready"; data: MatchGames }
  | { kind: "not-allowed" }
  | { kind: "not-found" };

/** 참가자가 아니거나 매치가 없으면 오류 대신 안내를 보여 줍니다. */
async function loadGames(matchId: string): Promise<Loaded> {
  try {
    return { kind: "ready", data: await getMatchGames(matchId) };
  } catch (error) {
    if (hasRpcErrorCode(error, RPC_ERROR.NOT_ALLOWED)) {
      return { kind: "not-allowed" };
    }
    if (hasRpcErrorCode(error, RPC_ERROR.INVALID_STATE)) {
      return { kind: "not-found" };
    }
    throw error;
  }
}

/** intervalMs마다 바뀌는 지금 시각 */
function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

type View = "GAME" | "PLAYER";

type SheetState =
  | { kind: "add"; title: string }
  | { kind: "edit"; title: string; game: MatchGame & { id: string } }
  | { kind: "forfeit" }
  | null;

/** 게임 목록 위의 안내 문구. 없으면 null */
function statusNote(data: MatchGames, mode: RecordMode) {
  if (mode.kind === "before-start") {
    return "경기가 시작된 뒤에 게임을 기록할 수 있어요.";
  }
  if (mode.kind !== "read-only") return null;
  if (mode.reason === "legacy") {
    return "이전 방식으로 기록된 결과예요. 세트마다 한 게임으로 보여 드려요.";
  }
  if (mode.reason === "confirming") return "결과를 확정하고 있어요.";
  if (mode.reason === "viewer") return null;
  const points =
    data.matchType === "RANKING" && data.myPoints
      ? ` ${myPointsCopy(data.myPoints.outcome, data.myPoints.points)}.`
      : "";
  return `결과가 확정됐어요.${points}`;
}

// MCH-05-01 결과 기록 (MCH-05-02 게임 추가 시트, MCH-05-03 게임 목록)
// 경기 참가자 누구나 게임을 더하고 고칠 수 있고, 경기가 끝나고 72시간이 지나면 자동으로 확정됩니다.
// 랭킹 매치는 확정될 때 플레이어마다 승리 4P, 무승부 2P, 패배 1P, 참가 1P, 기권·노쇼 -3P가 반영됩니다.
export default function ResultInputPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { matchId = "" } = useParams();
  const [resource, reload] = useAsyncResource(matchId || null, () =>
    loadGames(matchId),
  );
  const now = useNow(30_000);
  const [view, setView] = useState<View>("GAME");
  const [sheet, setSheet] = useState<SheetState>(null);
  const [toast, setToast] = useState<PageToastState>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // 저장한 뒤 다시 불러오는 동안의 옛 데이터. 그사이 추가·기권 저장은 옛 version으로 막히므로 잠시 끕니다.
  const [staleData, setStaleData] = useState<unknown>(null);

  const loaded = resource.status === "ready" ? resource.data : null;
  const data = loaded?.kind === "ready" ? loaded.data : null;
  const mode = data ? recordMode(data, now) : null;
  const editable = mode?.kind === "editable";
  const refreshing = data !== null && staleData === data;

  // 자동 확정 시각이 지났는데 아직 확정 전이면 다시 불러옵니다. DB가 읽을 때 확정하고 포인트를 반영합니다.
  // 기기 시계가 빠르거나 확정이 늦으면 확정될 때까지 30초마다 다시 불러옵니다.
  const confirming = mode?.kind === "read-only" && mode.reason === "confirming";
  const reloadWhileConfirming = useEffectEvent(reload);
  useEffect(() => {
    if (confirming) reloadWhileConfirming();
  }, [confirming, now]);

  /** 저장·삭제를 실행하고 결과에 따라 시트를 닫을지 정합니다. */
  async function runAction(
    action: () => Promise<unknown>,
    success: string,
  ): Promise<SheetOutcome> {
    setNotice(null);
    try {
      await action();
    } catch (error) {
      // 다른 참가자가 먼저 고쳤거나 확정되는 등 화면이 오래된 경우: 시트를 닫고 최신 기록을 불러옵니다.
      if (
        hasRpcErrorCode(error, RPC_ERROR.INVALID_STATE) ||
        hasRpcErrorCode(error, RPC_ERROR.DEADLINE_PASSED) ||
        hasRpcErrorCode(error, RPC_ERROR.NOT_ALLOWED)
      ) {
        setNotice(errorMessage(error));
        setStaleData(data);
        reload();
        return { close: true };
      }
      return { close: false, error: errorMessage(error) };
    }
    setToast({ message: success });
    setStaleData(data);
    reload();
    return { close: true };
  }

  function openEdit(game: MatchGame, number: number) {
    if (!game.id) return;
    setNotice(null);
    setSheet({
      kind: "edit",
      title: `게임 ${number}`,
      game: { ...game, id: game.id },
    });
  }

  const records = data ? playerRecords(data) : [];
  const forfeitNames = data
    ? data.players
        .filter((player) => data.forfeitIds.includes(player.userId))
        .map((player) => player.nickname)
    : [];
  const note = data && mode ? statusNote(data, mode) : null;

  return (
    <PageLayout
      header={
        <Header
          variant="subpage"
          title="결과 기록"
          onBack={() =>
            location.key === "default"
              ? void navigate(MATCH_STATUS_PATH)
              : void navigate(-1)
          }
        />
      }
    >
      <div className="flex flex-col gap-extra-large pt-unit-20 pb-[96px]">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`결과를 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}
        {loaded?.kind === "not-found" && (
          <ResultStateCard title="매치를 찾지 못했어요" />
        )}
        {loaded?.kind === "not-allowed" && (
          <ResultStateCard
            title="이 경기의 참가자만 결과를 볼 수 있어요"
            description="결과가 확정되면 누구나 볼 수 있어요."
          />
        )}

        {data && mode && (
          <>
            <section className="flex flex-col gap-medium">
              <h2 className="typography-headline-bold m-0 pl-inset-micro text-fg-neutral-default">
                매치 정보
              </h2>
              <div className="flex flex-col items-start">
                <SummaryBox
                  date={formatGameDate(data.startsAt)}
                  time={formatGameTimeRange(data.startsAt, data.endsAt)}
                  region={data.courtName}
                  matchType={matchFormatLabels[data.format]}
                  regionLabel="장소"
                />
                {editable && data.matchType === "RANKING" && (
                  <TextButton
                    label="기권 또는 중단된 매치예요"
                    aria-haspopup="dialog"
                    disabled={refreshing}
                    onClick={() => {
                      setNotice(null);
                      setSheet({ kind: "forfeit" });
                    }}
                  />
                )}
                {forfeitNames.length > 0 && (
                  <p className="typography-caption-r-regular m-0 pt-inset-small text-fg-neutral-tertiary">
                    기권·노쇼: {forfeitNames.join(", ")}
                  </p>
                )}
              </div>
            </section>

            {mode.kind === "blocked" ? (
              <ResultStateCard
                title={mode.title}
                description={mode.description}
              />
            ) : (
              <section className="flex flex-col gap-medium">
                <div className="flex flex-col gap-small">
                  <GameRecordTitle />
                  {mode.kind !== "before-start" && (
                    <div className="flex gap-micro">
                      <FilterChip
                        label="게임별"
                        selected={view === "GAME"}
                        onClick={() => setView("GAME")}
                      />
                      <FilterChip
                        label="플레이어별 보기"
                        selected={view === "PLAYER"}
                        onClick={() => setView("PLAYER")}
                      />
                    </div>
                  )}
                </div>

                {notice && <GuideNote tone="error">{notice}</GuideNote>}
                {note && <GuideNote>{note}</GuideNote>}

                <div className="flex flex-col gap-small">
                  {view === "GAME" &&
                    data.games.map((game, index) => (
                      <GameResultCard
                        key={game.id ?? `set-${index}`}
                        number={index + 1}
                        game={game}
                        onSelect={
                          editable && game.id
                            ? () => openEdit(game, index + 1)
                            : undefined
                        }
                      />
                    ))}
                  {view === "GAME" &&
                    data.games.length === 0 &&
                    mode.kind === "read-only" && (
                      <p className="typography-label-r-regular m-0 py-inset-medium text-center text-fg-neutral-tertiary">
                        기록한 게임이 없어요
                      </p>
                    )}
                  {view === "PLAYER" && (
                    <PlayerResultList
                      records={records}
                      showPoints={data.matchType === "RANKING" && !data.legacy}
                    />
                  )}
                  {editable && (
                    <ActionButton
                      variant="tertiary"
                      size="M"
                      fullWidth
                      aria-haspopup="dialog"
                      disabled={refreshing}
                      onClick={() => {
                        setNotice(null);
                        setSheet({
                          kind: "add",
                          title: `게임 ${data.games.length + 1}`,
                        });
                      }}
                    >
                      + 게임 추가
                    </ActionButton>
                  )}
                </div>
              </section>
            )}

            {sheet?.kind === "add" && (
              <GameSheet
                title={sheet.title}
                format={data.format}
                players={data.players}
                initial={emptyDraft()}
                onSubmit={(input) =>
                  runAction(
                    () => addMatchGame(data.matchId, data.version, input),
                    "게임을 추가했어요",
                  )
                }
                onDismiss={() => setSheet(null)}
              />
            )}
            {sheet?.kind === "edit" && (
              <GameSheet
                title={sheet.title}
                format={data.format}
                players={data.players}
                initial={draftOf(sheet.game, data.players)}
                onSubmit={(input) =>
                  runAction(
                    () =>
                      updateMatchGame(
                        sheet.game.id,
                        sheet.game.updatedAt,
                        input,
                      ),
                    "게임을 고쳤어요",
                  )
                }
                onDelete={() =>
                  runAction(
                    () => deleteMatchGame(sheet.game.id, sheet.game.updatedAt),
                    "게임을 지웠어요",
                  )
                }
                onDismiss={() => setSheet(null)}
              />
            )}
            {sheet?.kind === "forfeit" && (
              <ForfeitSheet
                players={data.players}
                initialIds={data.forfeitIds}
                onSubmit={(forfeitIds) =>
                  runAction(
                    () =>
                      setMatchForfeits(data.matchId, data.version, forfeitIds),
                    forfeitIds.length > 0
                      ? "기권·노쇼를 저장했어요"
                      : "기권·노쇼 기록을 지웠어요",
                  )
                }
                onDismiss={() => setSheet(null)}
              />
            )}
          </>
        )}
      </div>

      <ResultToast
        toast={toast}
        onDismiss={() => setToast(null)}
        persistent={
          data && editable ? confirmCountdown(data.deadline, now) : null
        }
      />
    </PageLayout>
  );
}
