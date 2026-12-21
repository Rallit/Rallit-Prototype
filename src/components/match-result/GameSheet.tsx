import { useState } from "react";
import type { MatchFormat } from "@/apis/matches.types";
import type { GameInput, GamePlayer } from "@/apis/matchResults.types";
import { GuideNote } from "@/components/common/GuideNote";
import { BottomCTA } from "@/design-system/BottomCTA";
import { BottomSheet } from "@/design-system/BottomSheet";
import { Dialog } from "@/design-system/Dialog";
import {
  cleanScore,
  draftInput,
  draftProblem,
  draftReady,
  maxPlayersPerSide,
  sameDraft,
  togglePlayer,
  type GameDraft,
} from "@/features/match-result/record";
import { GameSideCard, type GameSide } from "./GameSideCard";
import { PlayerSelectionMenu } from "./PlayerSelectionMenu";

/** 시트의 저장·삭제 결과. 닫지 않으면 시트 안에 오류 문구를 보여 줍니다. */
export type SheetOutcome = { close: true } | { close: false; error: string };

type GameSheetProps = {
  /** "게임 1" */
  title: string;
  format: MatchFormat;
  players: GamePlayer[];
  initial: GameDraft;
  /** 있으면 고치는 시트입니다(삭제 버튼이 생깁니다). */
  onDelete?: () => Promise<SheetOutcome>;
  onSubmit: (input: GameInput) => Promise<SheetOutcome>;
  onDismiss: () => void;
};

const sideKeys = {
  WIN: { ids: "winnerIds", score: "winnerScore" },
  LOSE: { ids: "loserIds", score: "loserScore" },
} as const;

function otherSide(side: GameSide): GameSide {
  return side === "WIN" ? "LOSE" : "WIN";
}

// MCH-05-02 게임 추가·수정 시트: WIN, LOSE 카드에 플레이어와 스코어(선택)를 넣습니다.
// 양쪽에 플레이어가 한 명 이상 있어야 저장할 수 있습니다.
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
  const [menuSide, setMenuSide] = useState<GameSide | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const editing = onDelete !== undefined;
  const max = maxPlayersPerSide(format);
  const problem = draftProblem(draft);
  const canSave =
    draftReady(draft) && !busy && !(editing && sameDraft(draft, initial));

  function sidePlayers(side: GameSide) {
    const ids = draft[sideKeys[side].ids];
    return ids
      .map((id) => players.find((player) => player.userId === id))
      .filter((player): player is GamePlayer => player !== undefined);
  }

  function expand(side: GameSide) {
    setMenuSide(null);
    setExpanded(side);
  }

  function closeMenu() {
    setMenuSide(null);
    // 플레이어를 고르고 나면 두 카드를 같은 너비로 돌려 양쪽을 함께 보여 줍니다.
    setExpanded(null);
  }

  function toggle(side: GameSide, userId: string) {
    const key = sideKeys[side].ids;
    const next = togglePlayer(draft[key], userId, max);
    setDraft({ ...draft, [key]: next });
    setError(null);
    if (next.length >= max && !draft[key].includes(userId)) closeMenu();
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

  function layoutOf(side: GameSide) {
    if (expanded === null) return "equal";
    return expanded === side ? "expanded" : "narrow";
  }

  function card(side: GameSide) {
    const keys = sideKeys[side];
    const taken = draft[sideKeys[otherSide(side)].ids];
    return (
      <GameSideCard
        side={side}
        layout={layoutOf(side)}
        players={sidePlayers(side)}
        score={draft[keys.score]}
        onScoreChange={(score) => {
          setDraft({ ...draft, [keys.score]: cleanScore(score) });
          setError(null);
        }}
        onExpand={() => expand(side)}
        onPickPlayers={() =>
          menuSide === side ? closeMenu() : setMenuSide(side)
        }
        menuOpen={menuSide === side}
        menu={
          menuSide === side && (
            <PlayerSelectionMenu
              label={`${side} 플레이어`}
              players={players.filter(
                (player) => !taken.includes(player.userId),
              )}
              selectedIds={draft[keys.ids]}
              full={max > 1 && draft[keys.ids].length >= max}
              onToggle={(userId) => toggle(side, userId)}
              onClose={closeMenu}
            />
          )
        }
      />
    );
  }

  const message = error ?? problem;

  return (
    <BottomSheet id="game-sheet" title={title} open onDismiss={onDismiss}>
      {(dismiss) => (
        <>
          <div className="mt-small box-border flex h-[224px] w-full gap-micro px-inset-large py-inset-small">
            {card("WIN")}
            {card("LOSE")}
          </div>
          {message && (
            <div className="px-inset-large pt-inset-small">
              <GuideNote tone="error">{message}</GuideNote>
            </div>
          )}
          <div className="py-inset-medium">
            {editing ? (
              <BottomCTA
                layout="horizontal"
                secondaryAction={{
                  variant: "tertiary",
                  children: "삭제하기",
                  disabled: busy,
                  onClick: () => setConfirmingDelete(true),
                }}
                primaryAction={{
                  children: busy ? "저장하는 중" : "수정하기",
                  disabled: !canSave,
                  onClick: () =>
                    void run(() => onSubmit(draftInput(draft)), dismiss),
                }}
              />
            ) : (
              <BottomCTA
                primaryAction={{
                  children: busy ? "추가하는 중" : "추가하기",
                  disabled: !canSave,
                  onClick: () =>
                    void run(() => onSubmit(draftInput(draft)), dismiss),
                }}
              />
            )}
          </div>
          {onDelete && (
            <Dialog
              open={confirmingDelete}
              title="게임을 지울까요?"
              description={`${title} 기록은 지우면 되돌릴 수 없어요.`}
              confirmLabel="지우기"
              onCancel={() => setConfirmingDelete(false)}
              onConfirm={() => {
                setConfirmingDelete(false);
                void run(onDelete, dismiss);
              }}
            />
          )}
        </>
      )}
    </BottomSheet>
  );
}
