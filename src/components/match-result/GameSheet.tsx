import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { MatchFormat } from "@/apis/matches.types";
import type { GameInput, GamePlayer } from "@/apis/matchResults.types";
import { GuideNote } from "@/components/common/GuideNote";
import { ActionButton } from "@/design-system/ActionButton";
import { BottomCTA } from "@/design-system/BottomCTA";
import { BottomSheet } from "@/design-system/BottomSheet";
import {
  canForfeit,
  cleanScore,
  draftInput,
  draftProblem,
  draftReady,
  maxPlayersPerSide,
  sameDraft,
  toggleForfeit,
  toggleSidePlayer,
  type GameDraft,
  type GameSide,
} from "@/features/match-result/record";
import { AvatarStack } from "./AvatarStack";
import { GameSideCard } from "./GameSideCard";
import { PlayerPickButton } from "./PlayerPickButton";
import { PlayerSelectionMenu } from "./PlayerSelectionMenu";

/** 시트의 저장·삭제 결과. 닫지 않으면 시트 안에 오류 문구를 보여 줍니다. */
export type SheetOutcome = { close: true } | { close: false; error: string };

type GameSheetProps = {
  /** "게임 1" */
  title: string;
  format: MatchFormat;
  players: GamePlayer[];
  initial: GameDraft;
  /** 있으면 고치는 시트입니다([삭제]와 [저장하기]가 생깁니다). */
  onDelete?: () => Promise<SheetOutcome>;
  onSubmit: (input: GameInput) => Promise<SheetOutcome>;
  onDismiss: () => void;
};

const sideKeys = {
  WIN: { ids: "winnerIds", score: "winnerScore" },
  LOSE: { ids: "loserIds", score: "loserScore" },
} as const;

// MCH-05-02 게임 추가 시트와 MCH-05-03-a 게임 고치기 시트입니다.
// WIN, LOSE 카드에 플레이어와 스코어(선택)를, 기권 줄에 기권한 플레이어를 넣습니다.
// 기권한 플레이어를 고르면 그쪽이 LOSE, 반대쪽이 WIN으로 정해집니다(features/match-result/record.ts).
export function GameSheet({
  title,
  format,
  players,
  initial,
  onDelete,
  onSubmit,
  onDismiss,
}: GameSheetProps) {
  const [draft, setDraft] = useState(initial);
  const [expanded, setExpanded] = useState<GameSide | null>(null);
  const [menu, setMenu] = useState<GameSide | "FORFEIT" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cardsRef = useRef<HTMLDivElement>(null);

  const max = maxPlayersPerSide(format);
  const playerIds = players.map((player) => player.userId);
  const problem = draftProblem(draft);
  const canSave = draftReady(draft, playerIds, max) && !busy;

  // 카드 밖(기권 줄, 제목, 버튼)을 누르면 펼친 카드를 접습니다. 다른 카드를 누르면 그 카드가 펼쳐집니다.
  // pointerdown에 접으면 누르던 자리가 밀려 클릭을 놓치므로 click에 접습니다.
  const collapse = useEffectEvent(() => setExpanded(null));
  useEffect(() => {
    if (!expanded) return;
    function collapseOnOutsideClick(event: MouseEvent) {
      if (
        event.target instanceof Node &&
        !cardsRef.current?.contains(event.target)
      ) {
        collapse();
      }
    }
    document.addEventListener("click", collapseOnOutsideClick, true);
    return () =>
      document.removeEventListener("click", collapseOnOutsideClick, true);
  }, [expanded]);

  function playersOf(ids: string[]) {
    return ids
      .map((id) => players.find((player) => player.userId === id))
      .filter((player): player is GamePlayer => player !== undefined);
  }

  function change(next: GameDraft) {
    setDraft(next);
    setError(null);
  }

  function toggleMenu(target: GameSide | "FORFEIT") {
    setMenu(menu === target ? null : target);
  }

  function pickPlayer(side: GameSide, userId: string) {
    const key = sideKeys[side].ids;
    const next = toggleSidePlayer(draft, side, userId, playerIds, max);
    change(next);
    // 한쪽을 다 고르면 두 카드를 같은 너비로 돌려 양쪽을 함께 보여 줍니다.
    if (next[key].length >= max && !draft[key].includes(userId)) {
      setMenu(null);
      setExpanded(null);
    }
  }

  function pickForfeit(userId: string) {
    const next = toggleForfeit(draft, userId, playerIds, max);
    change(next);
    if (next.forfeitIds.length >= max) setMenu(null);
  }

  async function run(
    action: () => Promise<SheetOutcome>,
    dismiss: (onConfirm?: () => void) => void,
  ) {
    setBusy(true);
    setError(null);
    const outcome = await action();
    if (outcome.close) {
      dismiss();
      return;
    }
    setBusy(false);
    setError(outcome.error);
  }

  function save(dismiss: () => void) {
    // 고치는 시트에서 바꾼 것이 없으면 저장하지 않고 닫습니다.
    if (onDelete && sameDraft(draft, initial)) {
      dismiss();
      return;
    }
    void run(() => onSubmit(draftInput(draft, playerIds, max)), dismiss);
  }

  function layoutOf(side: GameSide) {
    if (expanded === null) return "equal";
    return expanded === side ? "expanded" : "narrow";
  }

  function card(side: GameSide) {
    const keys = sideKeys[side];
    const ids = draft[keys.ids];
    const taken = draft[sideKeys[side === "WIN" ? "LOSE" : "WIN"].ids];
    return (
      <GameSideCard
        side={side}
        layout={layoutOf(side)}
        players={playersOf(ids)}
        score={draft[keys.score]}
        onScoreChange={(score) =>
          change({ ...draft, [keys.score]: cleanScore(score) })
        }
        onExpand={() => {
          setMenu(null);
          setExpanded(side);
        }}
        onExpandToPick={() => {
          setMenu(side);
          setExpanded(side);
        }}
        onCollapse={() => {
          setMenu(null);
          setExpanded(null);
        }}
        onPickPlayers={() => toggleMenu(side)}
        menuOpen={menu === side}
        menu={
          menu === side && (
            <PlayerSelectionMenu
              label={`${side} 플레이어`}
              players={players.filter(
                (player) => !taken.includes(player.userId),
              )}
              selectedIds={ids}
              disabledIds={
                max > 1 && ids.length >= max
                  ? playerIds.filter((id) => !ids.includes(id))
                  : []
              }
              onToggle={(userId) => pickPlayer(side, userId)}
              onClose={() => setMenu(null)}
            />
          )
        }
      />
    );
  }

  const message = error ?? problem;

  // 저장하는 중에 닫으면 저장이 끝날 때 새로 연 시트가 닫히므로, 끝날 때까지 닫지 못하게 합니다.
  return (
    <BottomSheet
      id="game-sheet"
      title={title}
      open
      onDismiss={onDismiss}
      dismissible={!busy}
    >
      {(dismiss) => (
        <>
          <div
            ref={cardsRef}
            className="box-border flex h-[224px] w-full gap-micro px-inset-large py-inset-small"
          >
            {card("WIN")}
            {card("LOSE")}
          </div>
          <div className="flex items-center justify-between gap-small p-inset-large">
            <span className="typography-headline-bold px-inset-micro text-fg-neutral-secondary">
              기권
            </span>
            <AvatarStack
              players={playersOf(draft.forfeitIds)}
              size="L"
              trailing={
                <PlayerPickButton
                  label="기권한 플레이어 고르기"
                  open={menu === "FORFEIT"}
                  onClick={() => toggleMenu("FORFEIT")}
                  menu={
                    menu === "FORFEIT" && (
                      <PlayerSelectionMenu
                        label="기권한 플레이어"
                        players={players}
                        selectedIds={draft.forfeitIds}
                        disabledIds={playerIds.filter(
                          (id) => !canForfeit(draft, id, max),
                        )}
                        onToggle={pickForfeit}
                        onClose={() => setMenu(null)}
                      />
                    )
                  }
                />
              }
            />
          </div>
          {message && (
            <div className="px-inset-large pb-inset-small">
              <GuideNote tone="error">{message}</GuideNote>
            </div>
          )}
          <div className="py-inset-medium">
            {onDelete ? (
              // [삭제] 1 : [저장하기] 2 (4572:41254). BottomCTA는 같은 너비만 있어 따로 놓습니다.
              <div className="flex gap-small px-inset-large">
                <div className="min-w-0 flex-1">
                  <ActionButton
                    variant="tertiary"
                    size="M"
                    fullWidth
                    disabled={busy}
                    onClick={() => void run(onDelete, dismiss)}
                  >
                    삭제
                  </ActionButton>
                </div>
                <div className="min-w-0 flex-2">
                  <ActionButton
                    size="M"
                    fullWidth
                    disabled={!canSave}
                    onClick={() => save(dismiss)}
                  >
                    {busy ? "저장하는 중" : "저장하기"}
                  </ActionButton>
                </div>
              </div>
            ) : (
              <BottomCTA
                primaryAction={{
                  children: busy ? "추가하는 중" : "추가하기",
                  disabled: !canSave,
                  onClick: () => save(dismiss),
                }}
              />
            )}
          </div>
        </>
      )}
    </BottomSheet>
  );
}
