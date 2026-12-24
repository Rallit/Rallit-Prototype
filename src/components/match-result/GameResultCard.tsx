import type { GamePlayer, MatchGame } from "@/apis/matchResults.types";
import { AvatarStack } from "./AvatarStack";

type GameResultCardProps = {
  /** 1부터 셉니다. */
  number: number;
  game: MatchGame;
  /** 마지막으로 고친 사람을 보여 줄지. 결과가 확정되면 숨깁니다(MCH-05-05). */
  showEditor: boolean;
  /** 있으면 카드를 눌러 게임을 고칩니다. */
  onSelect?: () => void;
};

type SideRowProps = {
  label: "승" | "패";
  players: GamePlayer[];
  score: number | null;
};

function SideRow({ label, players, score }: SideRowProps) {
  return (
    <span className="flex w-full items-center justify-between gap-small">
      <span className="flex min-w-0 items-center gap-small">
        <AvatarStack players={players} size="S" highlighted={label === "승"} />
        <span className="typography-label-r-regular min-w-0 truncate text-fg-neutral-secondary">
          {players.map((player) => player.nickname).join(", ")}
        </span>
      </span>
      <span className="typography-label-r-medium shrink-0 text-right whitespace-nowrap text-fg-neutral-default">
        {score === null ? label : `${label} ${score}`}
      </span>
    </span>
  );
}

// MCH-05-03 게임 목록의 카드 한 장: "1게임", 마지막으로 고친 사람, 이긴 쪽과 진 쪽
// 기권은 카드에 표시하지 않습니다(Figma 설명 4572:41064).
export function GameResultCard({
  number,
  game,
  showEditor,
  onSelect,
}: GameResultCardProps) {
  const content = (
    <>
      <span className="flex w-full items-center justify-between gap-small whitespace-nowrap">
        <span className="typography-caption-r-medium text-fg-neutral-tertiary">
          {number}게임
        </span>
        {showEditor && game.updatedByNickname && (
          <span className="typography-caption-r-regular min-w-0 truncate text-fg-neutral-subtle">
            마지막 수정: {game.updatedByNickname}
          </span>
        )}
      </span>
      <span className="flex w-full flex-col gap-micro">
        <SideRow label="승" players={game.winners} score={game.winnerScore} />
        <SideRow label="패" players={game.losers} score={game.loserScore} />
      </span>
    </>
  );
  const className =
    "box-border flex w-full flex-col items-start gap-small rounded-md border-0 bg-neutral-weak p-inset-medium text-left";

  if (!onSelect) return <div className={className}>{content}</div>;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-haspopup="dialog"
      className={`${className} cursor-pointer appearance-none`}
    >
      {content}
    </button>
  );
}
