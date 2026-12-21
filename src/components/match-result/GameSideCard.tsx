import type { ReactNode } from "react";
import addIcon from "../../../assets/icons/add-strong.svg";
import type { GamePlayer } from "@/apis/matchResults.types";
import { TextInputField } from "@/design-system/TextInputField";
import { AvatarStack } from "./AvatarStack";

export type GameSide = "WIN" | "LOSE";

type GameSideCardProps = {
  side: GameSide;
  /** equal 두 카드가 같은 너비, expanded 이 카드를 입력 중, narrow 다른 카드를 입력 중 */
  layout: "equal" | "expanded" | "narrow";
  players: GamePlayer[];
  score: string;
  onScoreChange: (score: string) => void;
  onExpand: () => void;
  /** 플레이어 고르기 버튼을 눌렀을 때 */
  onPickPlayers: () => void;
  menuOpen: boolean;
  /** 플레이어 고르기 메뉴. 버튼 옆에 띄웁니다. */
  menu?: ReactNode;
};

const titles: Record<GameSide, string> = { WIN: "WIN", LOSE: "LOSE" };

function AddCircle() {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-pill bg-neutral-default">
      <img src={addIcon} alt="" className="block" />
    </span>
  );
}

// MCH-05-02 게임 입력 시트의 WIN, LOSE 카드입니다.
// 누르면 펼쳐져 스코어(선택)와 플레이어를 입력하고, 다른 카드는 좁아집니다.
export function GameSideCard({
  side,
  layout,
  players,
  score,
  onScoreChange,
  onExpand,
  onPickPlayers,
  menuOpen,
  menu,
}: GameSideCardProps) {
  const title = (
    <span className="typography-title-bold w-full text-fg-neutral-secondary">
      {titles[side]}
    </span>
  );

  if (layout === "expanded") {
    return (
      <div className="box-border flex h-full min-w-0 flex-1 flex-col items-start justify-between rounded-md bg-secondary-inverse p-inset-medium">
        {title}
        <div className="flex w-full flex-col gap-medium">
          <div className="flex w-full items-center justify-between gap-small">
            <span
              aria-hidden="true"
              className="typography-label-r-regular whitespace-nowrap text-fg-neutral-secondary"
            >
              스코어(선택)
            </span>
            <div className="w-[120px] shrink-0">
              <TextInputField
                aria-label={`${titles[side]} 스코어(선택)`}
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
                <span className="relative shrink-0">
                  <button
                    type="button"
                    aria-label={`${titles[side]} 플레이어 고르기`}
                    aria-expanded={menuOpen}
                    onClick={onPickPlayers}
                    className="block cursor-pointer appearance-none rounded-pill border-0 bg-transparent p-0"
                  >
                    <AddCircle />
                  </button>
                  {menu}
                </span>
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
      onClick={onExpand}
      className={[
        "box-border flex h-full cursor-pointer appearance-none flex-col items-start justify-between rounded-md border-0 bg-neutral-weak p-inset-medium text-left",
        narrow ? "w-[100px] shrink-0" : "min-w-0 flex-1 basis-0",
      ].join(" ")}
    >
      <span className="flex w-full flex-col gap-micro">
        {title}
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
