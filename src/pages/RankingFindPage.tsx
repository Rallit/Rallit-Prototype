import { useState } from "react";
import { useNavigate } from "react-router";
import { listMyMatches, listOpenMatches } from "@/apis/matches";
import { getPlayerProfile, listProposalPlayers } from "@/apis/players";
import { getPlayerRanking } from "@/apis/rankings";
import { MatchCard } from "@/components/common/MatchCard";
import { NoticeCard } from "@/components/common/NoticeCard";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { RankingPlayerCard } from "@/components/ranking/RankingPlayerCard";
import { Badge } from "@/design-system/Badge";
import { FilterChip } from "@/design-system/FilterChip";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { TextButton } from "@/design-system/TextButton";
import { matchDetailPath } from "@/features/match/paths";
import { matchStateLabels } from "@/features/match/status";
import {
  firstWithRest,
  formatCareer,
  formatMatchDateTime,
  formatNtrp,
  formatNtrpRange,
  formatWon,
  matchFormatLabels,
  shortDistrict,
} from "@/features/player/format";
import {
  PLAYER_RANKING_PATH,
  playerProfilePath,
  proposePath,
} from "@/features/player/paths";
import {
  filterOpenMatches,
  ntrpRangeLabel,
  ntrpValue,
  rankRecommendedPlayers,
  type FindFilters,
} from "@/features/ranking/find";
import { RANKING_MATCH_CREATE_PATH } from "@/features/ranking/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useProposeReturn } from "@/hooks/useProposeReturn";
import { useAuthContext } from "@/hooks/useAuthContext";

const PLAYER_LIMIT = 6;
const MATCH_LIMIT = 5;

async function loadFind(userId: string) {
  const [me, openMatches, myMatches, players, weekRows, monthRows] =
    await Promise.all([
      getPlayerProfile(userId),
      listOpenMatches({ matchType: "RANKING" }),
      listMyMatches(),
      listProposalPlayers(),
      getPlayerRanking("WEEK"),
      getPlayerRanking("MONTH"),
    ]);
  // 이번 주 순위가 있으면 이번 주, 없으면 이번 달(시즌) 순위로 비슷한 상대를 찾습니다.
  const ranking = weekRows.some((row) => row.isMe) ? weekRows : monthRows;
  return {
    me,
    openMatches,
    joinedMatchIds: new Set(
      myMatches
        .filter((match) =>
          ["PENDING", "PAYMENT_PENDING", "CONFIRMED"].includes(match.myStatus),
        )
        .map((match) => match.id),
    ),
    players,
    ranking,
  };
}

// 랭킹 매치 상대 찾기(PLY-05-03 3156:22905): 필터(NTRP 범위·지역·이번 주), 열린 랭킹 매치(눌러서 매치 상세),
// 랭킹 매치 제안을 받는 플레이어([경기 제안]은 '랭킹 매치로 제안'을 켠 제안 시트), 랭킹 매치 직접 열기.
export default function RankingFindPage() {
  const navigate = useNavigate();
  // 상대에게 제안을 보내면 이 화면으로 돌아와 토스트를 띄웁니다.
  const { routeToast, goBack, proposeState } =
    useProposeReturn(PLAYER_RANKING_PATH);
  const [toast, setToast] = useState<PageToastState>(routeToast);
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(userId || null, () =>
    loadFind(userId),
  );
  const [filters, setFilters] = useState<FindFilters>({
    ntrp: true,
    area: false,
    thisWeek: false,
  });
  const [showAllMatches, setShowAllMatches] = useState(false);

  const data = resource.status === "ready" ? resource.data : null;
  const me = data?.me ?? null;
  const matches =
    data && me
      ? filterOpenMatches(data.openMatches, {
          me,
          joinedMatchIds: data.joinedMatchIds,
          filters,
        })
      : [];
  const players =
    data && me
      ? rankRecommendedPlayers(data.players, {
          me,
          ranking: data.ranking,
          filters,
          limit: PLAYER_LIMIT,
        })
      : [];
  const toggle = (key: keyof FindFilters) =>
    setFilters((current) => ({ ...current, [key]: !current[key] }));

  return (
    <PageLayout
      background="weak"
      header={
        <Header variant="subpage" title="랭킹 매치 상대 찾기" onBack={goBack} />
      }
    >
      <div className="flex flex-col gap-7 pt-inset-small pb-unit-32">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`랭킹 매치 정보를 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}

        {data && me && (
          <>
            <div
              role="group"
              aria-label="필터"
              className="relative -mx-unit-16 flex gap-small overflow-x-auto px-unit-16 [scrollbar-width:none]"
            >
              <FilterChip
                label={ntrpRangeLabel(ntrpValue(me.ntrp))}
                selected={filters.ntrp}
                onClick={() => toggle("ntrp")}
              />
              <FilterChip
                label={
                  me.activityDistricts.length > 0
                    ? firstWithRest(me.activityDistricts.map(shortDistrict))
                    : "내 지역"
                }
                selected={filters.area}
                disabled={me.activityDistricts.length === 0}
                onClick={() => toggle("area")}
              />
              <FilterChip
                label="이번 주"
                selected={filters.thisWeek}
                onClick={() => toggle("thisWeek")}
              />
            </div>

            <section className="flex flex-col gap-medium">
              <h2 className="typography-headline-bold m-0 text-fg-neutral-default">
                열린 랭킹 매치 {matches.length}
              </h2>
              {matches.length === 0 ? (
                <NoticeCard
                  title="조건에 맞는 열린 랭킹 매치가 없어요"
                  description="필터를 풀거나 아래 플레이어에게 랭킹 매치를 제안해 보세요"
                />
              ) : (
                (showAllMatches ? matches : matches.slice(0, MATCH_LIMIT)).map(
                  (match) => (
                    <MatchCard
                      key={match.id}
                      to={matchDetailPath(match.id)}
                      dateLabel={formatMatchDateTime(match.startsAt)}
                      courtName={match.courtName}
                      details={[
                        matchFormatLabels[match.format],
                        formatNtrpRange(match.ntrpMin, match.ntrpMax),
                      ]}
                      priceLabel={
                        match.feePerPerson > 0
                          ? formatWon(match.feePerPerson)
                          : undefined
                      }
                      badges={
                        <>
                          <Badge variant="brand">
                            {matchStateLabels[match.matchState]}{" "}
                            {match.activeCount}/{match.capacity}
                          </Badge>
                          <Badge variant="blue">{match.courtDistrict}</Badge>
                        </>
                      }
                    />
                  ),
                )
              )}
              {matches.length > MATCH_LIMIT && (
                <div className="flex justify-center">
                  <TextButton
                    label={
                      showAllMatches
                        ? "접기"
                        : `열린 랭킹 매치 더 보기 (${matches.length - MATCH_LIMIT})`
                    }
                    onClick={() => setShowAllMatches((current) => !current)}
                  />
                </div>
              )}
            </section>

            <section className="flex flex-col gap-medium">
              <h2 className="typography-headline-bold m-0 text-fg-neutral-default">
                랭킹 매치 제안을 받는 플레이어
              </h2>
              {players.length === 0 ? (
                <NoticeCard
                  title="조건에 맞는 플레이어가 없어요"
                  description="필터를 풀면 더 많은 플레이어를 볼 수 있어요"
                />
              ) : (
                <ul className="m-0 grid list-none grid-cols-2 gap-medium p-0">
                  {players.map(({ player, rank }) => (
                    <li key={player.userId} className="flex min-w-0">
                      <RankingPlayerCard
                        nickname={player.nickname}
                        rank={rank}
                        career={formatCareer(player.tennisStartedOn)}
                        ntrp={formatNtrp(player.ntrp)}
                        onOpen={() =>
                          void navigate(playerProfilePath(player.userId))
                        }
                        onPropose={() =>
                          void navigate(
                            proposePath(player.userId, { ranking: true }),
                            { state: proposeState },
                          )
                        }
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="flex flex-col items-center gap-2.5 pt-inset-small">
              <p className="typography-label-r-medium m-0 text-fg-neutral-tertiary">
                맞는 상대가 없나요?
              </p>
              <button
                type="button"
                onClick={() => void navigate(RANKING_MATCH_CREATE_PATH)}
                className="typography-label-l-medium box-border h-12 w-full cursor-pointer appearance-none rounded-md border-0 bg-neutral-default px-inset-extra-large text-fg-neutral-default"
              >
                랭킹 매치 직접 열기
              </button>
            </section>
          </>
        )}
      </div>
      <PageToast toast={toast} onDismiss={() => setToast(null)} bottom="page" />
    </PageLayout>
  );
}
