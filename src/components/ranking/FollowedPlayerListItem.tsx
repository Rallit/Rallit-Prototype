import type { FollowedPlayer } from "@/apis/follows.types";
import { Profile } from "@/design-system/Profile";
import { winRateLabel } from "@/features/ranking/period";
import { FollowToggleButton } from "./FollowToggleButton";
import { RankChange } from "./RankChange";

type FollowedPlayerListItemProps = {
  player: FollowedPlayer;
  onOpen: () => void;
  /** 편집 중이면 순위 대신 별 버튼을 보여 줍니다. */
  editing: boolean;
  following: boolean;
  pending: boolean;
  onToggle: () => void;
};

// 관심 플레이어 전체보기의 한 줄(시안 4129:34372): 이름, 이번 달 포인트·승률, 이번 달 순위와 변동.
export function FollowedPlayerListItem({
  player,
  onOpen,
  editing,
  following,
  pending,
  onToggle,
}: FollowedPlayerListItemProps) {
  return (
    <li className="flex items-center gap-medium rounded-md px-inset-micro py-inset-small">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 cursor-pointer appearance-none items-center gap-medium border-0 bg-transparent p-0 text-start"
      >
        <Profile size="S" />
        <span className="flex min-w-0 flex-1 flex-col gap-micro">
          <span className="typography-label-l-bold truncate text-fg-neutral-default">
            {player.nickname}
          </span>
          <span className="typography-caption-r-medium flex items-center gap-1.5 whitespace-nowrap text-fg-neutral-tertiary">
            <span>포인트 {player.points}P</span>
            <span
              aria-hidden="true"
              className="block h-[11px] w-px shrink-0 bg-stroke-neutral-default"
            />
            <span>승률 {winRateLabel(player.wins, player.losses)}</span>
          </span>
        </span>
      </button>
      {editing ? (
        <FollowToggleButton
          following={following}
          nickname={player.nickname}
          disabled={pending}
          onToggle={onToggle}
          className="-mr-2.5"
        />
      ) : (
        <span className="flex shrink-0 flex-col items-end gap-0.5">
          <span className="typography-label-l-bold text-fg-neutral-default">
            {player.pointsRank === null ? "-" : `${player.pointsRank}위`}
          </span>
          {player.pointsRank !== null && (
            <RankChange change={player.rankChange} />
          )}
        </span>
      )}
    </li>
  );
}
