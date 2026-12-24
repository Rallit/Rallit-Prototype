import type { MouseEvent, ReactNode } from "react";
import type { GamePlayer } from "@/apis/matchResults.types";
import { TextInputField } from "@/design-system/TextInputField";
import type { GameSide } from "@/features/match-result/record";
import { AvatarStack } from "./AvatarStack";
import { AddCircle, PlayerPickButton } from "./PlayerPickButton";

type GameSideCardProps = {
  side: GameSide;
  /** equal 두 카드가 같은 너비, expanded 이 카드를 입력 중, narrow 다른 카드를 입력 중 */
  layout: "equal" | "expanded" | "narrow";
  players: GamePlayer[];
  score: string;
  onScoreChange: (score: string) => void;
  onExpand: () => void;
  /** 접힌 카드의 +를 눌렀을 때. 펼치면서 플레이어 고르기 메뉴도 엽니다. */
  onExpandToPick: () => void;
  /** 펼친 카드를 다시 눌렀을 때 */
  onCollapse: () => void;
  /** 플레이어 고르기 버튼을 눌렀을 때 */
  onPickPlayers: () => void;
  menuOpen: boolean;
  /** 플레이어 고르기 메뉴. 버튼 옆에 띄웁니다. */
  menu?: ReactNode;
};

// MCH-05-02 게임 입력 시트의 WIN, LOSE 카드입니다.
// 누르면 펼쳐져 스코어(선택)와 플레이어를 입력하고, 다른 카드는 좁아집니다. 다시 누르면 접힙니다.
export function GameSideCard({
  side,
  layout,
  players,
  score,
  onScoreChange,
  onExpand,
  onExpandToPick,
  onCollapse,
  onPickPlayers,
  menuOpen,
  menu,
}: GameSideCardProps) {
  if (layout === "expanded") {
    /** 스코어 입력칸, 버튼, 메뉴가 아닌 곳을 누르면 접습니다. */
    function collapseOnTap(event: MouseEvent<HTMLDivElement>) {
      const target = event.target as Element;
      if (!target.closest("button, [data-score], [role=group]")) onCollapse();
    }
    return (
      <div
        onClick={collapseOnTap}
        className="box-border flex h-full min-w-0 flex-1 flex-col items-start justify-between rounded-md bg-secondary-inverse p-inset-medium"
      >
        <button
          type="button"
          aria-expanded
          onClick={onCollapse}
          className="typography-title-bold w-full cursor-pointer appearance-none border-0 bg-transparent p-0 text-left text-fg-neutral-secondary"
        >
          {side}
        </button>
        <div className="flex w-full flex-col gap-medium">
          <div className="flex w-full items-center justify-between gap-small">
            <span
              aria-hidden="true"
              className="typography-label-r-regular whitespace-nowrap text-fg-neutral-secondary"
            >
              스코어(선택)
            </span>
            <div data-score className="w-[120px] shrink-0">
              <TextInputField
                aria-label={`${side} 스코어(선택)`}
                inputMode="numeric"
                autoComplete="off"
                placeholder="숫자 입력"
                value={score}
                onChange={(event) => onScoreChange(event.target.value)}
              />
            </div>
          </div>
          <div className="flex w-full items-center justify-between gap-small py-inset-small">
            <span className="typography-label-r-regular whitespace-nowrap text-fg-neutral-secondary">
              플레이어
            </span>
            <AvatarStack
              players={players}
              size="L"
              trailing={
                <PlayerPickButton
                  label={`${side} 플레이어 고르기`}
                  open={menuOpen}
                  onClick={onPickPlayers}
                  menu={menu}
                />
              }
            />
          </div>
        </div>
      </div>
    );
  }

  const narrow = layout === "narrow";
  const scoreLine = !narrow && score !== "" && (
    <span className="typography-label-r-regular text-fg-neutral-tertiary">
      스코어 {score}
    </span>
  );
  return (
    <button
      type="button"
      aria-expanded={false}
      onClick={(event) => {
        const target = event.target as Element;
        if (target.closest("[data-add-player]")) onExpandToPick();
        else onExpand();
      }}
      className={[
        "box-border flex h-full cursor-pointer appearance-none flex-col items-start justify-between rounded-md border-0 bg-neutral-weak p-inset-medium text-left",
        narrow ? "w-[100px] shrink-0" : "min-w-0 flex-1 basis-0",
      ].join(" ")}
    >
      <span className="flex w-full flex-col gap-micro">
        <span className="typography-title-bold w-full text-fg-neutral-secondary">
          {side}
        </span>
        {scoreLine}
      </span>
      {!narrow && players.length > 0 && (
        <span className="flex w-full flex-col">
          {players.map((player) => (
            <span
              key={player.userId}
              className="typography-body-regular w-full truncate text-fg-neutral-secondary"
            >
              {player.nickname}
            </span>
          ))}
        </span>
      )}
      <span
        className={`flex w-full items-center py-inset-small ${
          players.length > 0 ? "justify-start" : "justify-end"
        }`}
      >
        {players.length === 0 ? (
          <AddCircle />
        ) : (
          <AvatarStack
            players={players}
            size="L"
            trailing={narrow ? undefined : <AddCircle />}
          />
        )}
      </span>
    </button>
  );
}
