import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { applyToMatch, listMyMatches, listOpenMatches } from "@/apis/matches";
import type { MatchCard } from "@/apis/matches.types";
import { getPlayerProfile, listProposalPlayers } from "@/apis/players";
import { getPlayerRanking } from "@/apis/rankings";
import { NoticeCard } from "@/components/common/NoticeCard";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { MatchInfoCard } from "@/components/match/MatchInfoCard";
import { PlayerCard } from "@/components/player/PlayerCard";
import { Badge } from "@/design-system/Badge";
import { Dialog } from "@/design-system/Dialog";
import { FilterChip } from "@/design-system/FilterChip";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { TextButton } from "@/design-system/TextButton";
import {
  errorMessage,
  firstWithRest,
  formatCareer,
  formatMatchDateTime,
  formatNtrp,
  shortDistrict,
} from "@/features/player/format";
import {
  MATCHING_PLAYERS_PATH,
  PLAYER_RANKING_PATH,
  playerProfilePath,
  proposeEntry,
} from "@/features/player/paths";
import {
  filterOpenMatches,
  ntrpRangeLabel,
  ntrpValue,
  rankRecommendedPlayers,
  type FindFilters,
} from "@/features/ranking/find";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";
import { matchBadgeLabel } from "@/features/match/status";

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

// 랭킹 매치 상대 찾기: 필터(NTRP 범위·지역·이번 주), 열린 랭킹 매치(눌러서 신청),
// 랭킹 매치 제안을 받는 플레이어([경기 제안]은 '랭킹 매치로 제안'을 켠 제안 시트), 랭킹 매치 직접 열기.
export default function RankingFindPage() {
  const navigate = useNavigate();
  const location = useLocation();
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
  const [applyTarget, setApplyTarget] = useState<MatchCard | null>(null);
  const [openInfo, setOpenInfo] = useState(false);
  const [showAllMatches, setShowAllMatches] = useState(false);
  const [toast, setToast] = useState<PageToastState>(null);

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

  async function apply(match: MatchCard) {
    try {
      await applyToMatch(match.id);
      setToast({
        message: "신청했어요. 호스트가 수락하면 입금 대기로 바뀌어요",
      });
      reload();
    } catch (error) {
      setToast({ message: errorMessage(error), error: true });
    }
  }

  return (
    <PageLayout
      background="weak"
      header={
        <Header
          variant="subpage"
          title="랭킹 매치 상대 찾기"
          tone="strong"
          onBack={() =>
            location.key === "default"
              ? void navigate(PLAYER_RANKING_PATH)
              : void navigate(-1)
          }
        />
      }
    >
      <div className="flex flex-col gap-inset-extra-large pt-inset-small pb-inset-extra-large">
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
              className="-mx-unit-16 flex gap-small overflow-x-auto px-unit-16 [scrollbar-width:none]"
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
                    <button
                      key={match.id}
                      type="button"
                      onClick={() => setApplyTarget(match)}
                      aria-label={`${formatMatchDateTime(match.startsAt)} ${match.courtName} 랭킹 매치 신청`}
                      className="box-border w-full cursor-pointer appearance-none rounded-lg border-0 bg-neutral-default p-inset-large text-start"
                    >
                      <MatchInfoCard
                        match={match}
                        leadingBadge={
                          <Badge variant="brand">
                            {matchBadgeLabel(match)}
                          </Badge>
                        }
                      />
                    </button>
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
                    <li key={player.userId} className="flex">
                      <PlayerCard
                        nickname={player.nickname}
                        badge={rank ? `${rank}위` : undefined}
                        career={formatCareer(player.tennisStartedOn)}
                        ntrp={formatNtrp(player.ntrp)}
                        onOpen={() =>
                          void navigate(playerProfilePath(player.userId))
                        }
                        onPropose={() => {
                          const { to, state } = proposeEntry(
                            me.profileCompleted,
                            player.userId,
                            { ranking: true },
                          );
                          void navigate(to, { state });
                        }}
                        className="flex-1"
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="flex flex-col items-center gap-small">
              <p className="typography-label-r-medium m-0 text-fg-neutral-tertiary">
                맞는 상대가 없나요?
              </p>
              <button
                type="button"
                onClick={() => setOpenInfo(true)}
                className="typography-label-l-medium box-border h-12 w-full cursor-pointer appearance-none rounded-md border-0 bg-neutral-default text-fg-neutral-default"
              >
                랭킹 매치 직접 열기
              </button>
            </section>
          </>
        )}
      </div>

      <Dialog
        open={applyTarget !== null}
        title="이 랭킹 매치에 신청할까요?"
        description={
          applyTarget
            ? `${formatMatchDateTime(applyTarget.startsAt)} ${applyTarget.courtName}. 호스트가 수락하면 입금 대기로 바뀌어요.`
            : undefined
        }
        confirmLabel="신청하기"
        cancelLabel="닫기"
        onCancel={() => setApplyTarget(null)}
        onConfirm={() => {
          const target = applyTarget;
          setApplyTarget(null);
          if (target) void apply(target);
        }}
      />
      <Dialog
        open={openInfo}
        title="랭킹 매치 열기는 준비 중이에요"
        description="지금은 플레이어에게 랭킹 매치로 제안하면 상대가 수락할 때 매치가 만들어져요."
        confirmLabel="플레이어 고르기"
        cancelLabel="닫기"
        onCancel={() => setOpenInfo(false)}
        onConfirm={() => {
          setOpenInfo(false);
          void navigate(MATCHING_PLAYERS_PATH);
        }}
      />
      <PageToast toast={toast} onDismiss={() => setToast(null)} bottom="page" />
    </PageLayout>
  );
}
