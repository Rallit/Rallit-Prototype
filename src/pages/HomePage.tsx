import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  addFavoriteDistrict,
  getHomeFilter,
  listFavoriteDistricts,
  listHomeMatches,
  listSavedTimeRanges,
  removeFavoriteDistrict,
  saveHomeFilter,
  saveTimeRange,
} from "@/apis/home";
import type { HomeFilter, SavedTimeRange } from "@/apis/home.types";
import { getMatchCard } from "@/apis/matches";
import type { MatchCard as MatchCardData } from "@/apis/matches.types";
import { listMyResultTasks } from "@/apis/matchResults";
import type { ResultTask } from "@/apis/matchResults.types";
import { getPlayerProfile, savePlayerPreferences } from "@/apis/players";
import type { PlayerProfile } from "@/apis/players.types";
import { MatchCard } from "@/components/common/MatchCard";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { TabLayout } from "@/components/common/TabLayout";
import { ConditionSheet } from "@/components/home/ConditionSheet";
import { DateTimeSheet } from "@/components/home/DateTimeSheet";
import { DistrictSheet } from "@/components/home/DistrictSheet";
import { HomeFilterBar, type HomeSheet } from "@/components/home/HomeFilterBar";
import { ResultBanner } from "@/components/home/ResultBanner";
import { Badge } from "@/design-system/Badge";
import { FAB } from "@/design-system/FAB";
import { Header } from "@/design-system/Header";
import {
  DEFAULT_HOME_FILTER,
  chipLabel,
  conditionFilterCount,
  dateFilterCount,
  visibleHomeMatches,
} from "@/features/home/filter";
import { bannerDateLabel, matchConditionDetails } from "@/features/home/labels";
import {
  MATCH_CREATE_PATH,
  matchDetailPath,
  resultInputPath,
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

type ResultBannerData = { task: ResultTask; hostNickname: string | null };

type HomeData = {
  matches: MatchCardData[];
  filter: HomeFilter | null;
  profile: PlayerProfile | null;
  favorites: string[];
  savedRanges: SavedTimeRange[];
  banner: ResultBannerData | null;
};

/** 결과를 입력할 지난 경기 중 첫 건. 불러오지 못해도 홈은 보여 줍니다. */
async function loadResultBanner(): Promise<ResultBannerData | null> {
  try {
    const task = (await listMyResultTasks()).find(
      (item) => item.task === "INPUT",
    );
    if (!task) return null;
    const card = await getMatchCard(task.matchId).catch(() => null);
    return { task, hostNickname: card?.hostNickname ?? null };
  } catch {
    return null;
  }
}

async function loadHome(userId: string): Promise<HomeData> {
  // 목록만 꼭 있어야 합니다. 저장한 필터, 프로필, 즐겨찾기, 저장 시간대는 불러오지 못하면 빈 값으로 둡니다.
  const [matches, filter, profile, favorites, savedRanges, banner] =
    await Promise.all([
      listHomeMatches(userId),
      getHomeFilter().catch(() => null),
      getPlayerProfile(userId).catch(() => null),
      listFavoriteDistricts().catch((): string[] => []),
      listSavedTimeRanges().catch((): SavedTimeRange[] => []),
      loadResultBanner(),
    ]);
  return { matches, filter, profile, favorites, savedRanges, banner };
}

// HOME-01-01 홈(매치 찾기): 결과 입력 배너, 필터와 정렬, 공개 모집 매치 목록, 매치 열기 버튼.
// 필터를 적용하면 다시 불러오지 않고 바로 목록을 거르고, 다음에 열 때를 위해 저장합니다.
export default function HomePage() {
  const navigate = useNavigate();
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(userId || null, () =>
    loadHome(userId),
  );
  const loaded = resource.status === "ready" ? resource.data : null;

  // 불러온 값을 화면에서 바꾸면 여기에 둡니다(다시 불러올 때까지 우선).
  const [filterEdit, setFilterEdit] = useState<HomeFilter | null>(null);
  const [favoritesEdit, setFavoritesEdit] = useState<string[] | null>(null);
  const [rangesEdit, setRangesEdit] = useState<SavedTimeRange[] | null>(null);
  const [profileEdit, setProfileEdit] = useState<PlayerProfile | null>(null);
  const [sheet, setSheet] = useState<HomeSheet | null>(null);
  const [toast, setToast] = useState<PageToastState>(null);

  const filter = filterEdit ?? loaded?.filter ?? DEFAULT_HOME_FILTER;
  const favorites = favoritesEdit ?? loaded?.favorites ?? [];
  const savedRanges = rangesEdit ?? loaded?.savedRanges ?? [];
  const profile = profileEdit ?? loaded?.profile ?? null;
  const matches = loaded
    ? visibleHomeMatches(loaded.matches, filter, profile)
    : [];

  // 필터 저장은 한 번에 하나씩, 마지막에 고른 값이 마지막으로 저장되게 합니다.
  const pendingFilter = useRef<HomeFilter | null>(null);
  const savingFilter = useRef(false);
  const favoritePending = useRef(new Set<string>());

  async function saveLatestFilter() {
    if (savingFilter.current) return;
    savingFilter.current = true;
    while (pendingFilter.current) {
      const next = pendingFilter.current;
      pendingFilter.current = null;
      try {
        await saveHomeFilter(next, userId);
      } catch (error) {
        setToast({ message: errorMessage(error), error: true });
      }
    }
    savingFilter.current = false;
  }

  function applyFilter(next: HomeFilter) {
    setFilterEdit(next);
    pendingFilter.current = next;
    void saveLatestFilter();
  }

  async function toggleFavorite(district: string) {
    // 같은 지역의 추가·삭제 요청이 겹치면 DB와 화면이 어긋나므로, 요청이 끝날 때까지 다시 누르지 못하게 합니다.
    if (favoritePending.current.has(district)) return;
    favoritePending.current.add(district);
    const before = favorites;
    const adding = !before.includes(district);
    setFavoritesEdit(toggleValue(before, district));
    try {
      if (adding) await addFavoriteDistrict(district, userId);
      else await removeFavoriteDistrict(district, userId);
    } catch (error) {
      setFavoritesEdit(before);
      setToast({ message: errorMessage(error), error: true });
    } finally {
      favoritePending.current.delete(district);
    }
  }

  async function savePreferences(
    change:
      | Pick<PlayerProfile, "activityDistricts">
      | Pick<PlayerProfile, "preferredFormats" | "sameGenderOnly">,
    message: string,
  ): Promise<boolean> {
    if (!profile) {
      setToast({ message: "프로필을 불러오지 못했어요", error: true });
      return false;
    }
    try {
      const saved = await savePlayerPreferences(
        {
          activityDistricts: profile.activityDistricts,
          preferredTimeSlots: profile.preferredTimeSlots,
          preferredFormats: profile.preferredFormats,
          sameGenderOnly: profile.sameGenderOnly,
          ...change,
        },
        userId,
      );
      setProfileEdit(saved);
      setToast({ message });
      return true;
    } catch (error) {
      setToast({ message: errorMessage(error), error: true });
      return false;
    }
  }

  async function saveRange(startHour: number, endHour: number) {
    try {
      setRangesEdit(await saveTimeRange(startHour, endHour, userId));
    } catch (error) {
      setToast({ message: errorMessage(error), error: true });
    }
  }

  const banner = loaded?.banner ?? null;

  return (
    <TabLayout
      header={
        <Header
          variant="logo"
          onNotifications={() => void navigate(NOTIFICATIONS_PATH)}
        />
      }
    >
      <div className="flex flex-col gap-extra-large pt-inset-medium pb-[88px]">
        {banner && (
          <ResultBanner
            dateLabel={bannerDateLabel(
              banner.task.startsAt,
              banner.task.endsAt,
            )}
            courtName={banner.task.courtName}
            hostNickname={banner.hostNickname}
            to={resultInputPath(banner.task.matchId)}
          />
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
              onSort={(sort) => applyFilter({ ...filter, sort })}
              onOpenSheet={setSheet}
              onToggleRanking={() =>
                applyFilter({ ...filter, rankingOnly: !filter.rankingOnly })
              }
            />
          </div>

          {resource.status === "loading" && <StatusMessage kind="loading" />}
          {resource.status === "error" && (
            <StatusMessage
              kind="error"
              message={resource.message}
              onRetry={reload}
            />
          )}
          {loaded && matches.length === 0 && (
            <p className="typography-body-regular m-0 py-inset-extra-large text-center text-fg-neutral-tertiary">
              아직 조건에 맞는 매치가 없어요
            </p>
          )}
          {matches.length > 0 && (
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
          )}
        </section>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(87px+env(safe-area-inset-bottom,0px))] z-10 mx-auto box-border flex w-full max-w-[480px] justify-end px-unit-16">
        <FAB
          label="매치 열기"
          className="pointer-events-auto"
          onClick={() => void navigate(MATCH_CREATE_PATH)}
        />
      </div>

      {sheet === "date" && (
        <DateTimeSheet
          filter={filter}
          savedRanges={savedRanges}
          onSaveRange={saveRange}
          onApply={(value) => applyFilter({ ...filter, ...value })}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === "district" && (
        <DistrictSheet
          selected={filter.districts}
          favorites={favorites}
          onToggleFavorite={(district) => void toggleFavorite(district)}
          onApply={(districts) => applyFilter({ ...filter, districts })}
          onSaveRegion={async (districts) => {
            const saved = await savePreferences(
              { activityDistricts: districts },
              "주 활동지역을 저장했어요",
            );
            if (saved) applyFilter({ ...filter, districts });
            return saved;
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === "condition" && (
        <ConditionSheet
          filter={filter}
          onApply={(value) => applyFilter({ ...filter, ...value })}
          onSaveDefault={async (value) => {
            const saved = await savePreferences(
              {
                preferredFormats: value.formats,
                sameGenderOnly: value.sameGenderOnly,
              },
              "기본 조건을 저장했어요",
            );
            if (saved) applyFilter({ ...filter, ...value });
            return saved;
          }}
          onClose={() => setSheet(null)}
        />
      )}

      <PageToast toast={toast} onDismiss={() => setToast(null)} />
    </TabLayout>
  );
}
