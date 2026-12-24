import { useEffect, useEffectEvent, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import {
  addMatchGame,
  deleteMatchGame,
  getMatchGames,
  updateMatchGame,
} from "@/apis/matchResults";
import type { MatchGame, MatchGames } from "@/apis/matchResults.types";
import { RPC_ERROR, hasRpcErrorCode } from "@/apis/rpcErrors";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { ResultStateCard } from "@/components/match/ResultStateCard";
import {
  GameSheet,
  type SheetOutcome,
} from "@/components/match-result/GameSheet";
import { MatchResultBody } from "@/components/match-result/MatchResultBody";
import { ResultToast } from "@/components/match-result/ResultToast";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import {
  RESULT_CONTACT_MESSAGE,
  confirmCountdown,
} from "@/features/match-result/format";
import {
  draftOf,
  emptyDraft,
  recordMode,
} from "@/features/match-result/record";
import { errorMessage } from "@/features/player/format";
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

type SheetState =
  | { kind: "add"; title: string }
  | { kind: "edit"; title: string; game: MatchGame & { id: string } }
  | null;

// MCH-05-01 결과 기록 (MCH-05-02 게임 추가 시트, MCH-05-03 게임 목록, MCH-05-04 플레이어별 보기)
// 경기 참가자 누구나 게임을 더하고 고칠 수 있고, 경기가 끝나고 72시간이 지나면 자동으로 확정됩니다.
// 확정된 뒤에 들어오면(결과 확정 알림 등) MCH-05-05 매치 결과로 보여 줍니다.
export default function ResultInputPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { matchId = "" } = useParams();
  const [resource, reload] = useAsyncResource(matchId || null, () =>
    loadGames(matchId),
  );
  const now = useNow(30_000);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [toast, setToast] = useState<PageToastState>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // 저장한 뒤 다시 불러오는 동안의 옛 데이터. 그사이 게임을 더하거나 고치면 옛 version으로 막히므로 잠시 끕니다.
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
    setStaleData(data);
    reload();
    return { close: true };
  }

  function openEdit(game: MatchGame, number: number) {
    // 다시 불러오기 전의 옛 수정 시각으로 열면 저장할 때 막힙니다.
    if (!game.id || refreshing) return;
    setNotice(null);
    setSheet({
      kind: "edit",
      title: `게임 ${number}`,
      game: { ...game, id: game.id },
    });
  }

  // 기록할 수 있거나 곧 확정될 때는 "결과 기록", 확정됐거나 기록하지 않는 매치는 "매치 결과"
  const closed =
    mode?.kind === "blocked" || (mode?.kind === "read-only" && !confirming);

  return (
    <PageLayout
      header={
        <Header
          variant="subpage"
          title={closed ? "매치 결과" : "결과 기록"}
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
            <MatchResultBody
              data={data}
              mode={mode}
              notice={notice}
              addDisabled={refreshing}
              onAddGame={() => {
                setNotice(null);
                setSheet({
                  kind: "add",
                  title: `게임 ${data.games.length + 1}`,
                });
              }}
              onSelectGame={openEdit}
              onContact={() => setToast({ message: RESULT_CONTACT_MESSAGE })}
            />

            {sheet?.kind === "add" && (
              <GameSheet
                title={sheet.title}
                format={data.format}
                players={data.players}
                initial={emptyDraft()}
                onSubmit={(input) =>
                  runAction(() =>
                    addMatchGame(data.matchId, data.version, input),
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
                  runAction(() =>
                    updateMatchGame(sheet.game.id, sheet.game.updatedAt, input),
                  )
                }
                onDelete={() =>
                  runAction(() =>
                    deleteMatchGame(sheet.game.id, sheet.game.updatedAt),
                  )
                }
                onDismiss={() => setSheet(null)}
              />
            )}
          </>
        )}
      </div>

      <ResultToast
        message={data && editable ? confirmCountdown(data.deadline, now) : null}
      />
      <PageToast toast={toast} onDismiss={() => setToast(null)} bottom="page" />
    </PageLayout>
  );
}
