import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { listFollowedPlayers } from "@/apis/follows";
import { getPlayerRanking } from "@/apis/rankings";
import { StatusMessage } from "@/components/common/StatusMessage";
import { TabLayout } from "@/components/common/TabLayout";
import { PlayerTabHeader } from "@/components/player/PlayerTabHeader";
import { FollowBanner } from "@/components/ranking/FollowBanner";
import { FollowedPlayersRow } from "@/components/ranking/FollowedPlayersRow";
import { FollowPickerSheet } from "@/components/ranking/FollowPickerSheet";
import { MyRankCard } from "@/components/ranking/MyRankCard";
import { RankingCarousel } from "@/components/ranking/RankingCarousel";
import { RankingTable } from "@/components/ranking/RankingTable";
import { TopThreeCard } from "@/components/ranking/TopThreeCard";
import { BottomCTA } from "@/design-system/BottomCTA";
import { FilterChip } from "@/design-system/FilterChip";
import { playerProfilePath } from "@/features/player/paths";
import {
  pointsToNextRank,
  rankingPeriods,
  readRankingView,
  weekEndDdayLabel,
  writeRankingView,
  type RankingView,
} from "@/features/ranking/period";
import {
  FOLLOWING_PLAYERS_PATH,
  RANKING_FIND_PATH,
} from "@/features/ranking/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";
import { useFollowPicker } from "@/hooks/useFollowPicker";

async function loadRankings() {
  const [week, month] = await Promise.all([
    getPlayerRanking("WEEK", 0),
    getPlayerRanking("MONTH", 0),
  ]);
  return { WEEK: week, MONTH: month };
}

// 플레이어 탭 > 랭킹 (PLY-05-01 4182:40980, 빈 화면 4182:41265).
// 관심 플레이어, 이번 주 TOP 3와 내 순위(넘기는 카드), 월간·주간 순위표, 아래 [랭킹 매치 상대 찾기].
export default function PlayerRankingPage() {
  const navigate = useNavigate();
  const { authState } = useAuthContext();
  const myUserId =
    authState.status === "authenticated" ? authState.user.id : "";
  // 기간과 정렬은 주소에 둡니다. 상대 프로필을 보고 돌아와도 고른 값이 그대로입니다.
  const [searchParams, setSearchParams] = useSearchParams();
  const { period, sort } = readRankingView(searchParams);
  const changeView = (view: Partial<RankingView>) =>
    setSearchParams(
      (current) =>
        writeRankingView(current, { ...readRankingView(current), ...view }),
      { replace: true, preventScrollReset: true },
    );
  const [ranking, reloadRanking] = useAsyncResource("ranking", loadRankings);
  const [follows, reloadFollows] = useAsyncResource(
    "follows",
    listFollowedPlayers,
  );
  const picker = useFollowPicker(myUserId, reloadFollows);
  const [ddayLabel] = useState(() => weekEndDdayLabel());

  const openPlayer = (userId: string) =>
    void navigate(playerProfilePath(userId));
  const goFind = () => void navigate(RANKING_FIND_PATH);
  const data = ranking.status === "ready" ? ranking.data : null;
  const me = data?.WEEK.find((row) => row.isMe) ?? null;

  return (
    <TabLayout header={<PlayerTabHeader />}>
      <div className="flex flex-col pb-[96px]">
        {follows.status === "error" && (
          <div className="mt-inset-medium">
            <StatusMessage
              kind="error"
              message={`관심 플레이어를 불러오지 못했어요. ${follows.message}`}
              onRetry={reloadFollows}
            />
          </div>
        )}
        {follows.status === "ready" &&
          (follows.data.length === 0 ? (
            <div className="mt-inset-medium">
              <FollowBanner onClick={picker.openPicker} />
            </div>
          ) : (
            <FollowedPlayersRow
              players={follows.data}
              onAdd={picker.openPicker}
              onSeeAll={() => void navigate(FOLLOWING_PLAYERS_PATH)}
              onOpenPlayer={openPlayer}
            />
          ))}

        <div className="flex flex-col gap-unit-16 pt-unit-20">
          {ranking.status === "loading" && <StatusMessage kind="loading" />}
          {ranking.status === "error" && (
            <StatusMessage
              kind="error"
              message={`랭킹을 불러오지 못했어요. ${ranking.message}`}
              onRetry={reloadRanking}
            />
          )}
          {data && (
            <>
              <RankingCarousel
                label="이번 주 랭킹"
                slides={[
                  {
                    key: "top3",
                    content: (
                      <TopThreeCard
                        rows={data.WEEK}
                        ddayLabel={ddayLabel}
                        onOpenPlayer={openPlayer}
                      />
                    ),
                  },
                  {
                    key: "me",
                    content: (
                      <MyRankCard
                        me={me}
                        pointsToNext={
                          me ? pointsToNextRank(data.WEEK, me) : null
                        }
                      />
                    ),
                  },
                ]}
              />

              <div
                role="group"
                aria-label="순위표 기간"
                className="flex gap-small"
              >
                {rankingPeriods.map((option) => (
                  <FilterChip
                    key={option.value}
                    label={option.label}
                    selected={period === option.value}
                    onClick={() => changeView({ period: option.value })}
                  />
                ))}
              </div>

              <RankingTable
                period={period}
                rows={data[period]}
                sort={sort}
                onSortChange={(next) => changeView({ sort: next })}
                onOpenPlayer={openPlayer}
              />
            </>
          )}
        </div>
      </div>

      {/* 하단 탭 바로 위에 붙는 버튼(PLY-05-01 BottomCTA). 하단 탭 높이는 71px입니다. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(71px+env(safe-area-inset-bottom,0px))] z-1 mx-auto w-full max-w-[480px] py-inset-large">
        <div className="pointer-events-auto">
          <BottomCTA
            primaryAction={{ children: "랭킹 매치 상대 찾기", onClick: goFind }}
          />
        </div>
      </div>

      <FollowPickerSheet {...picker.sheetProps} />
    </TabLayout>
  );
}
