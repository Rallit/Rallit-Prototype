import { useState } from "react";
import { useNavigate } from "react-router";
import { getPlayerRanking } from "@/apis/rankings";
import type { PlayerRankingPeriod } from "@/apis/rankings.types";
import { StatusMessage } from "@/components/common/StatusMessage";
import { TabLayout } from "@/components/common/TabLayout";
import { PlayerTabSwitch } from "@/components/player/PlayerTabSwitch";
import { MyRankCard } from "@/components/ranking/MyRankCard";
import {
  PeriodStartCard,
  PreviousResultCard,
} from "@/components/ranking/PeriodStartCard";
import { RankingTable } from "@/components/ranking/RankingTable";
import { FilterChip } from "@/design-system/FilterChip";
import { playerProfilePath } from "@/features/player/paths";
import {
  periodInfo,
  periodLabels,
  periodUnits,
  pointsToNextRank,
  type RankingSort,
} from "@/features/ranking/period";
import { RANKING_FIND_PATH } from "@/features/ranking/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";

const PERIODS: PlayerRankingPeriod[] = ["WEEK", "MONTH"];

async function loadRanking(period: PlayerRankingPeriod) {
  const [rows, previousRows] = await Promise.all([
    getPlayerRanking(period, 0),
    getPlayerRanking(period, -1),
  ]);
  return { rows, previousRows };
}

// 플레이어 탭 > 랭킹. [이번 주 | 이번 달], 내 순위, 순위표(포인트순·참여순).
// 이번 기간에 내 경기가 없으면 주 시작 화면(첫 경기 안내와 지난 기간 결과)을 보여 줍니다.
export default function PlayerRankingPage() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<PlayerRankingPeriod>("WEEK");
  const [sort, setSort] = useState<RankingSort>("POINTS");
  const [resource, reload] = useAsyncResource(period, () =>
    loadRanking(period),
  );
  const [info] = useState(() => ({
    WEEK: periodInfo("WEEK"),
    MONTH: periodInfo("MONTH"),
  }));

  const data = resource.status === "ready" ? resource.data : null;
  const me = data?.rows.find((row) => row.isMe) ?? null;
  const unit = periodUnits[period];
  const goFind = () => void navigate(RANKING_FIND_PATH);

  return (
    <TabLayout title="플레이어">
      <div className="flex flex-col gap-inset-extra-large pt-inset-small pb-inset-extra-large">
        <PlayerTabSwitch />

        <div className="flex flex-col gap-small">
          <div role="group" aria-label="기간" className="flex gap-small">
            {PERIODS.map((value) => (
              <FilterChip
                key={value}
                label={periodLabels[value]}
                selected={period === value}
                onClick={() => setPeriod(value)}
              />
            ))}
          </div>
          <p className="typography-caption-r-regular m-0 flex items-center gap-small text-fg-neutral-tertiary">
            <span>{info[period].rangeLabel}</span>
            <span
              aria-hidden="true"
              className="block h-3 w-px bg-stroke-neutral-default"
            />
            <span className="typography-caption-r-bold text-fg-accent-default">
              {info[period].remainingLabel}
            </span>
          </p>
        </div>

        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`랭킹을 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}

        {data && (
          <>
            {me ? (
              <MyRankCard
                me={me}
                pointsToNext={pointsToNextRank(data.rows, me)}
                onFind={goFind}
              />
            ) : (
              <>
                <PeriodStartCard unit={unit} onFind={goFind} />
                <PreviousResultCard unit={unit} rows={data.previousRows} />
              </>
            )}

            <RankingTable
              rows={data.rows}
              sort={sort}
              onSortChange={setSort}
              onOpenPlayer={(userId) =>
                void navigate(playerProfilePath(userId))
              }
              emptyMessage={`아직 이번 ${unit} 경기를 친 사람이 없어요`}
            />
          </>
        )}
      </div>
    </TabLayout>
  );
}
