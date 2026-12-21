import { useState } from "react";
import type { GamePlayer } from "@/apis/matchResults.types";
import { GuideNote } from "@/components/common/GuideNote";
import { BottomCTA } from "@/design-system/BottomCTA";
import { BottomSheet } from "@/design-system/BottomSheet";
import { Checkbox } from "@/design-system/Checkbox";
import type { SheetOutcome } from "./GameSheet";

type ForfeitSheetProps = {
  players: GamePlayer[];
  initialIds: string[];
  onSubmit: (forfeitIds: string[]) => Promise<SheetOutcome>;
  onDismiss: () => void;
};

// '기권 또는 중단된 매치예요'를 눌렀을 때: 기권하거나 오지 않은 플레이어를 고릅니다(랭킹 매치만).
// 고른 플레이어는 결과가 확정될 때 랭킹 포인트 3P가 빠집니다. 모두 고를 수는 없습니다.
export function ForfeitSheet({
  players,
  initialIds,
  onSubmit,
  onDismiss,
}: ForfeitSheetProps) {
  const [selectedIds, setSelectedIds] = useState(initialIds);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const all = selectedIds.length >= players.length;
  const unchanged =
    selectedIds.length === initialIds.length &&
    selectedIds.every((id) => initialIds.includes(id));

  function toggle(userId: string) {
    setError(null);
    setSelectedIds((current) =>
      current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId],
    );
  }

  async function save(dismiss: () => void) {
    setBusy(true);
    setError(null);
    const outcome = await onSubmit(selectedIds);
    if (outcome.close) {
      dismiss();
      return;
    }
    setBusy(false);
    setError(outcome.error);
  }

  return (
    <BottomSheet
      id="forfeit-sheet"
      title="기권·노쇼한 플레이어"
      open
      onDismiss={onDismiss}
    >
      {(dismiss) => (
        <>
          <div className="flex flex-col gap-medium px-inset-large pt-inset-small">
            <p className="typography-label-r-regular m-0 break-keep text-fg-neutral-secondary">
              경기 중에 기권했거나 오지 않은 플레이어를 골라 주세요. 결과가
              확정되면 고른 플레이어는 랭킹 포인트 3P가 빠지고, 다른 플레이어는
              게임 기록대로 반영돼요.
            </p>
            <ul className="m-0 flex list-none flex-col p-0">
              {players.map((player) => (
                <li key={player.userId}>
                  <label className="flex h-12 cursor-pointer items-center gap-small">
                    <Checkbox
                      checked={selectedIds.includes(player.userId)}
                      onChange={() => toggle(player.userId)}
                    />
                    <span className="typography-body-regular min-w-0 truncate text-fg-neutral-default">
                      {player.nickname}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            {(error || all) && (
              <GuideNote tone="error">
                {error ?? "모든 참가자를 고를 수는 없어요."}
              </GuideNote>
            )}
          </div>
          <div className="py-inset-medium">
            <BottomCTA
              primaryAction={{
                children: busy ? "저장하는 중" : "저장하기",
                disabled: busy || all || unchanged,
                onClick: () => void save(dismiss),
              }}
            />
          </div>
        </>
      )}
    </BottomSheet>
  );
}
