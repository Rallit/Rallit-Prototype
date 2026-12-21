import type { ReactNode } from "react";
import type { GamePlayer } from "@/apis/matchResults.types";
import { PlayerAvatar } from "./PlayerAvatar";

type AvatarStackProps = {
  players: GamePlayer[];
  size: "S" | "L";
  highlighted?: boolean;
  /** 마지막 원 위에 겹쳐 놓을 것 (예: 플레이어 고르기 버튼) */
  trailing?: ReactNode;
};

// 프로필 원을 겹쳐 놓습니다. 20px은 8px, 40px은 12px씩 겹칩니다.
export function AvatarStack({
  players,
  size,
  highlighted = false,
  trailing,
}: AvatarStackProps) {
  const overlap = size === "S" ? "-mr-2" : "-mr-3";
  return (
    <span className="flex shrink-0 items-center">
      {players.map((player, index) => (
        <PlayerAvatar
          key={player.userId}
          nickname={player.nickname}
          size={size}
          highlighted={highlighted}
          className={
            index < players.length - 1 || trailing ? overlap : undefined
          }
        />
      ))}
      {trailing}
    </span>
  );
}
