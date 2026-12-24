import { useState } from "react";
import { Link } from "react-router";
import forwardIcon from "../../../assets/icons/forward-strong-small.svg";
import type { MatchGame, MatchGames } from "@/apis/matchResults.types";
import { GuideNote } from "@/components/common/GuideNote";
import { ResultStateCard } from "@/components/match/ResultStateCard";
import { ActionButton } from "@/design-system/ActionButton";
import { FilterChip } from "@/design-system/FilterChip";
import { SummaryBox } from "@/design-system/SummaryBox";
import { TextButton } from "@/design-system/TextButton";
import { matchDetailPath } from "@/features/match/paths";
import {
  formatGameDate,
  formatGameTimeRange,
} from "@/features/match-result/format";
import { playerRecords, type RecordMode } from "@/features/match-result/record";
import { matchFormatLabels } from "@/features/player/format";
import { GameResultCard } from "./GameResultCard";
import { PlayerResultList } from "./PlayerResultList";

type MatchResultBodyProps = {
  data: MatchGames;
  mode: RecordMode;
  /** 저장하지 못한 이유 등 게임 목록 위의 안내 */
  notice?: string | null;
  /** 저장한 뒤 다시 불러오는 동안 [+ 게임 추가]를 잠시 끕니다. */
  addDisabled?: boolean;
  onAddGame?: () => void;
  onSelectGame?: (game: MatchGame, number: number) => void;
  /** 확정된 결과의 '문의하기' */
  onContact: () => void;
};

/** 게임 목록 위의 안내 문구. 없으면 null */
function statusNote(mode: RecordMode) {
  if (mode.kind === "before-start") {
    return "경기가 시작된 뒤에 게임을 기록할 수 있어요.";
  }
  if (mode.kind !== "read-only") return null;
  if (mode.reason === "legacy") {
    return "이전 방식으로 기록된 결과예요. 세트마다 한 게임으로 보여 드려요.";
  }
  return mode.reason === "confirming" ? "결과를 확정하고 있어요." : null;
}

// MCH-05의 매치 정보와 게임 기록입니다. 기록하는 화면(MCH-05-01, 03, 04)과 확정된 화면(MCH-05-05)이 함께 씁니다.
export function MatchResultBody({
  data,
  mode,
  notice,
  addDisabled = false,
  onAddGame,
  onSelectGame,
  onContact,
}: MatchResultBodyProps) {
  const [view, setView] = useState<"GAME" | "PLAYER">("GAME");
  const editable = mode.kind === "editable";
  const closed = mode.kind === "read-only" && mode.reason !== "confirming";
  const note = statusNote(mode);

  return (
    <>
      <section className="flex flex-col gap-medium">
        <h2 className="typography-headline-bold m-0 pl-inset-micro">
          <Link
            to={matchDetailPath(data.matchId)}
            className="-my-2.5 inline-flex min-h-11 items-center gap-micro text-fg-neutral-default no-underline"
          >
            매치 정보
            <img src={forwardIcon} alt="" className="block shrink-0" />
          </Link>
        </h2>
        <SummaryBox
          date={formatGameDate(data.startsAt)}
          time={formatGameTimeRange(data.startsAt, data.endsAt)}
          region={data.courtName}
          matchType={matchFormatLabels[data.format]}
          regionLabel="장소"
        />
      </section>

      {mode.kind === "blocked" ? (
        <ResultStateCard title={mode.title} description={mode.description} />
      ) : (
        <section className="flex flex-col gap-medium">
          <div className="flex flex-col gap-small">
            <div className="flex items-center justify-between px-inset-micro">
              <h2 className="typography-headline-bold m-0 text-fg-neutral-default">
                게임 기록
              </h2>
              {closed && (
                <TextButton
                  label="문의하기"
                  onClick={onContact}
                  className="-my-2.5"
                />
              )}
            </div>
            {mode.kind !== "before-start" && (
              <div className="flex gap-micro">
                <FilterChip
                  label="게임별"
                  selected={view === "GAME"}
                  onClick={() => setView("GAME")}
                />
                <FilterChip
                  label="플레이어별 보기"
                  selected={view === "PLAYER"}
                  onClick={() => setView("PLAYER")}
                />
              </div>
            )}
          </div>

          {notice && <GuideNote tone="error">{notice}</GuideNote>}
          {note && <GuideNote>{note}</GuideNote>}

          {view === "PLAYER" ? (
            <PlayerResultList records={playerRecords(data)} />
          ) : (
            <div className="flex flex-col gap-small">
              {data.games.map((game, index) => (
                <GameResultCard
                  key={game.id ?? `set-${index}`}
                  number={index + 1}
                  game={game}
                  showEditor={!closed}
                  onSelect={
                    editable && onSelectGame && game.id
                      ? () => onSelectGame(game, index + 1)
                      : undefined
                  }
                />
              ))}
              {closed && data.games.length === 0 && (
                <p className="typography-label-r-regular m-0 py-inset-medium text-center text-fg-neutral-tertiary">
                  {data.matchType === "RANKING"
                    ? "기록한 게임이 없어 무효 처리됐어요"
                    : "기록한 게임이 없어요"}
                </p>
              )}
              {editable && onAddGame && (
                <ActionButton
                  variant="tertiary"
                  size="M"
                  fullWidth
                  aria-haspopup="dialog"
                  disabled={addDisabled}
                  onClick={onAddGame}
                >
                  + 게임 추가
                </ActionButton>
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}
