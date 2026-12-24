import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  addFavoriteDistrict,
  getSavedHomeFilter,
  listFavoriteDistricts,
  listMyFinishedMatches,
  listSavedTimeRanges,
  removeFavoriteDistrict,
  removeSavedTimeRange,
  saveHomeFilter,
  saveLastCondition,
  saveTimeRange,
} from "@/apis/home";
import type {
  HomeCondition,
  HomeFilter,
  SavedTimeRange,
} from "@/apis/home.types";
import { MatchCard } from "@/components/common/MatchCard";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { TabLayout } from "@/components/common/TabLayout";
import { ConditionSheet } from "@/components/home/ConditionSheet";
import { CreateMatchButton } from "@/components/home/CreateMatchButton";
import { DateTimeSheet } from "@/components/home/DateTimeSheet";
import { DistrictSheet } from "@/components/home/DistrictSheet";
import { HomeFilterBar, type HomeSheet } from "@/components/home/HomeFilterBar";
import { ListEndTrigger } from "@/components/home/ListEndTrigger";
import { MatchListError } from "@/components/home/MatchListError";
import { MatchListSkeleton } from "@/components/home/MatchListSkeleton";
import { ResultBanner } from "@/components/home/ResultBanner";
import { Badge } from "@/design-system/Badge";
import { Header } from "@/design-system/Header";
import {
  DEFAULT_HOME_FILTER,
  chipLabel,
  conditionFilterCount,
  dateFilterCount,
} from "@/features/home/filter";
import { matchConditionDetails } from "@/features/home/labels";
import { recallHomeFilter, rememberHomeFilter } from "@/features/home/session";
import {
  FINISHED_MATCHES_PATH,
  MATCH_CREATE_PATH,
  matchDetailPath,
} from "@/features/match/paths";
import { matchBadgeLabel } from "@/features/match/status";
import { NOTIFICATIONS_PATH } from "@/features/notification/paths";
import { toggleValue } from "@/features/player/options";
import {
  errorMessage,
  formatMatchDateTime,
  formatWon,
} from "@/features/player/format";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";
import { useHomeMatches } from "@/hooks/useHomeMatches";
import { useScrolledDown } from "@/hooks/useScrolledDown";

type HomeExtras = {
  favorites: string[];
  savedRanges: SavedTimeRange[];
  hasFinished: boolean;
};

/** 목록이 아닌 것들. 불러오지 못해도 홈은 보여 줍니다. */
async function loadExtras(): Promise<HomeExtras> {
  const [favorites, savedRanges, hasFinished] = await Promise.all([
    listFavoriteDistricts().catch((): string[] => []),
    listSavedTimeRanges().catch((): SavedTimeRange[] => []),
    listMyFinishedMatches().then(
      (matches) => matches.length > 0,
      () => false,
    ),
  ]);
  return { favorites, savedRanges, hasFinished };
}

// HOME-01-01 홈(매치 찾기): 결과 입력 배너, 필터와 정렬, 공개 모집 매치 목록(무한 스크롤), 매치 열기 버튼.
// 필터를 적용하면 목록을 처음부터 다시 불러오고, 다음에 열 때를 위해 저장합니다.
export default function HomePage() {
  const navigate = useNavigate();
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [extras] = useAsyncResource(userId || null, loadExtras);
  const [saved] = useAsyncResource(userId || null, () =>
    getSavedHomeFilter().catch(() => null),
  );
  const loadedExtras = extras.status === "ready" ? extras.data : null;
  const loadedSaved = saved.status === "ready" ? saved.data : null;

  // 불러온 값을 화면에서 바꾸면 여기에 둡니다(다시 불러올 때까지 우선).
  const [filterEdit, setFilterEdit] = useState<HomeFilter | null>(() =>
    recallHomeFilter(userId),
  );
  const [conditionEdit, setConditionEdit] = useState<HomeCondition | null>(
    null,
  );
  const [favoritesEdit, setFavoritesEdit] = useState<string[] | null>(null);
  const [rangesEdit, setRangesEdit] = useState<SavedTimeRange[] | null>(null);
  const [sheet, setSheet] = useState<HomeSheet | null>(null);
  const [toast, setToast] = useState<PageToastState>(null);
  const scrolledDown = useScrolledDown();

  const filter = filterEdit ?? loadedSaved?.filter ?? DEFAULT_HOME_FILTER;
  const lastCondition = conditionEdit ?? loadedSaved?.lastCondition ?? null;
  const favorites = favoritesEdit ?? loadedExtras?.favorites ?? [];
  const savedRanges = rangesEdit ?? loadedExtras?.savedRanges ?? [];
  // 저장한 필터를 읽기 전에는 목록을 부르지 않습니다(다른 필터로 두 번 부르지 않게).
  const filterReady = filterEdit !== null || saved.status !== "loading";
  const { status, matches, hasMore, loadMore, reload } = useHomeMatches(
    userId,
    filterReady ? filter : null,
  );

  // 필터 저장은 한 번에 하나씩, 마지막에 고른 값이 마지막으로 저장되게 합니다.
  const pendingFilter = useRef<HomeFilter | null>(null);
  const pendingCondition = useRef<HomeCondition | null>(null);
  const savingFilter = useRef(false);
  const favoritePending = useRef(new Set<string>());

  async function savePending() {
    if (savingFilter.current) return;
    savingFilter.current = true;
    while (pendingFilter.current || pendingCondition.current) {
      const nextFilter = pendingFilter.current;
      const nextCondition = pendingCondition.current;
      pendingFilter.current = null;
      pendingCondition.current = null;
      try {
        if (nextFilter) await saveHomeFilter(nextFilter, userId);
        if (nextCondition) await saveLastCondition(nextCondition, userId);
      } catch (error) {
        setToast({ message: errorMessage(error), error: true });
      }
    }
    savingFilter.current = false;
  }

  function applyFilter(change: Partial<HomeFilter>) {
    const next = { ...filter, ...change };
    setFilterEdit(next);
    rememberHomeFilter(userId, next);
    pendingFilter.current = next;
    void savePending();
  }

  function applyCondition(condition: HomeCondition) {
    // 아무것도 고르지 않은 적용은 기억하지 않습니다. 이전 설정이 빈 값으로 덮이지 않게 하려는 것입니다.
    if (conditionFilterCount(condition) > 0) {
      setConditionEdit(condition);
      pendingCondition.current = condition;
    }
    applyFilter(condition);
  }

  async function toggleFavorite(district: string) {
    // 같은 지역의 추가·삭제 요청이 겹치면 DB와 화면이 어긋나므로, 요청이 끝날 때까지 다시 누르지 못하게 합니다.
    if (favoritePending.current.has(district)) return;
    favoritePending.current.add(district);
    const adding = !favorites.includes(district);
    const toggle = () =>
      setFavoritesEdit((current) =>
        toggleValue(current ?? favorites, district),
      );
    toggle();
    try {
      if (adding) await addFavoriteDistrict(district, userId);
      else await removeFavoriteDistrict(district, userId);
    } catch (error) {
      toggle();
      setToast({ message: errorMessage(error), error: true });
    } finally {
      favoritePending.current.delete(district);
    }
  }

  async function saveRange(startHour: number, endHour: number) {
    try {
      setRangesEdit(await saveTimeRange(startHour, endHour, userId));
    } catch (error) {
      setToast({ message: errorMessage(error), error: true });
    }
  }

  async function removeRange(range: SavedTimeRange) {
    setRangesEdit((current) =>
      (current ?? savedRanges).filter((item) => item.id !== range.id),
    );
    try {
      await removeSavedTimeRange(range.id);
    } catch (error) {
      setToast({ message: errorMessage(error), error: true });
      // 지우지 못했으면 DB에 남은 목록으로 되돌립니다.
      const rest = await listSavedTimeRanges().catch(() => null);
      if (rest) setRangesEdit(rest);
    }
  }

  return (
    <TabLayout
      header={
        <Header
          variant="logo"
          onNotifications={() => void navigate(NOTIFICATIONS_PATH)}
        />
      }
    >
      <div className="flex flex-col gap-extra-large pt-inset-large-plus pb-[88px]">
        {loadedExtras?.hasFinished && (
          <ResultBanner to={FINISHED_MATCHES_PATH} />
        )}

        <section className="flex flex-col gap-medium">
          <div className="flex flex-col gap-small">
            <h2 className="typography-heading-bold m-0 text-fg-neutral-default">
              매치 찾기
            </h2>
            <HomeFilterBar
              sort={filter.sort}
              dateLabel={chipLabel("일시", dateFilterCount(filter))}
              dateSelected={dateFilterCount(filter) > 0}
              districtLabel={chipLabel("지역", filter.districts.length)}
              districtSelected={filter.districts.length > 0}
              conditionLabel={chipLabel("조건", conditionFilterCount(filter))}
              conditionSelected={conditionFilterCount(filter) > 0}
              rankingOnly={filter.rankingOnly}
              onSort={(sort) => applyFilter({ sort })}
              onOpenSheet={setSheet}
              onToggleRanking={() =>
                applyFilter({ rankingOnly: !filter.rankingOnly })
              }
            />
          </div>

          {status === "loading" && <MatchListSkeleton />}
          {status === "error" && <MatchListError onRetry={reload} />}
          {status === "ready" && matches.length === 0 && (
            <p className="typography-body-regular m-0 py-inset-extra-large text-center text-fg-neutral-tertiary">
              아직 조건에 맞는 매치가 없어요
            </p>
          )}
          {matches.length > 0 && (
            <div className="flex flex-col gap-small">
              <ul className="m-0 flex list-none flex-col gap-small p-0">
                {matches.map((match) => (
                  <li key={match.id}>
                    <MatchCard
                      to={matchDetailPath(match.id)}
                      dateLabel={formatMatchDateTime(match.startsAt)}
                      courtName={match.courtName}
                      details={matchConditionDetails(match)}
                      priceLabel={formatWon(match.feePerPerson)}
                      badges={
                        <>
                          <Badge>{matchBadgeLabel(match)}</Badge>
                          {match.matchType === "RANKING" && (
                            <Badge variant="blue">랭킹</Badge>
                          )}
                        </>
                      }
                    />
                  </li>
                ))}
              </ul>
              {status === "ready" && hasMore && (
                <ListEndTrigger key={matches.length} onReach={loadMore} />
              )}
              {status === "loadingMore" && (
                <MatchListSkeleton label="매치를 더 불러오는 중이에요" />
              )}
              {status === "moreError" && <MatchListError onRetry={loadMore} />}
            </div>
          )}
        </section>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(87px+env(safe-area-inset-bottom,0px))] z-10 mx-auto box-border flex w-full max-w-[480px] justify-end px-unit-16">
        <CreateMatchButton
          collapsed={scrolledDown}
          onClick={() => void navigate(MATCH_CREATE_PATH)}
        />
      </div>

      {sheet === "date" && (
        <DateTimeSheet
          filter={filter}
          savedRanges={savedRanges}
          onSaveRange={saveRange}
          onRemoveRange={(range) => void removeRange(range)}
          onApply={applyFilter}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === "district" && (
        <DistrictSheet
          selected={filter.districts}
          favorites={favorites}
          onToggleFavorite={(district) => void toggleFavorite(district)}
          onApply={(districts) => applyFilter({ districts })}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === "condition" && (
        <ConditionSheet
          condition={filter}
          lastCondition={lastCondition}
          onApply={applyCondition}
          onClose={() => setSheet(null)}
        />
      )}

      <PageToast toast={toast} onDismiss={() => setToast(null)} />
    </TabLayout>
  );
}
