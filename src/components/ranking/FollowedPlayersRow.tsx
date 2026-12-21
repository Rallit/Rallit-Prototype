import { useId } from "react";
import addIcon from "../../../assets/icons/add-16.svg";
import type { FollowedPlayer } from "@/apis/follows.types";
import { TextButton } from "@/design-system/TextButton";
import { followStatus, type FollowStatus } from "@/features/ranking/follow";
import { useHorizontalMouseDrag } from "@/hooks/useHorizontalMouseDrag";

type FollowedPlayersRowProps = {
  players: FollowedPlayer[];
  onAdd: () => void;
  onSeeAll: () => void;
  onOpenPlayer: (userId: string) => void;
};

const toneStyles: Record<FollowStatus["tone"], string> = {
  accent: "text-fg-accent-default",
  tertiary: "text-fg-neutral-tertiary",
  subtle: "text-fg-neutral-subtle",
};

// 랭킹 화면의 관심 플레이어 줄(PLY-05-01 4182:40980). 맨 앞 [추가] 칸은 시안(4032:43703)을 따릅니다.
// 사진을 받지 않으므로 썸네일은 빈 칸으로 둡니다.
export function FollowedPlayersRow({
  players,
  onAdd,
  onSeeAll,
  onOpenPlayer,
}: FollowedPlayersRowProps) {
  const titleId = useId();
  const drag = useHorizontalMouseDrag();

  return (
    <section aria-labelledby={titleId} className="flex flex-col">
      <div className="flex items-center justify-between px-inset-small">
        <h2
          id={titleId}
          className="typography-label-r-medium m-0 text-fg-neutral-default"
        >
          관심 플레이어
        </h2>
        <TextButton label="전체보기" onClick={onSeeAll} />
      </div>
      <div
        {...drag}
        className="relative -mx-unit-16 -mt-unit-8 overflow-x-auto px-unit-16 py-inset-small [scrollbar-width:none]"
      >
        <ul className="m-0 flex w-max list-none gap-small p-0">
          <li>
            <button
              type="button"
              onClick={onAdd}
              aria-label="관심 플레이어 추가"
              className="flex w-[60px] cursor-pointer appearance-none flex-col items-center gap-micro border-0 bg-transparent p-0"
            >
              <span className="grid h-[72px] w-[60px] place-items-center rounded-md bg-stroke-neutral-weak">
                <img src={addIcon} alt="" className="block" />
              </span>
              <span className="flex w-full flex-col text-center">
                <span className="typography-caption-r-medium text-fg-neutral-default">
                  추가
                </span>
                <span
                  aria-hidden="true"
                  className="typography-caption-s-medium"
                >
                  &nbsp;
                </span>
              </span>
            </button>
          </li>
          {players.map((player) => {
            const status = followStatus(player);
            return (
              <li key={player.userId}>
                <button
                  type="button"
                  onClick={() => onOpenPlayer(player.userId)}
                  aria-label={`${player.nickname}, ${status.description}, 프로필 보기`}
                  className="flex w-[60px] cursor-pointer appearance-none flex-col items-center gap-micro border-0 bg-transparent p-0"
                >
                  <span className="block h-[72px] w-[60px] rounded-md bg-neutral-default inset-ring inset-ring-stroke-neutral-default" />
                  <span className="flex w-full flex-col text-center">
                    <span className="typography-caption-r-medium truncate text-fg-neutral-default">
                      {player.nickname}
                    </span>
                    <span
                      className={`typography-caption-s-medium truncate ${toneStyles[status.tone]}`}
                    >
                      {status.label}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
