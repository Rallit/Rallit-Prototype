import type { HomeCondition, HomeFilter, HomeSort } from "@/apis/home.types";
import type { MatchCard } from "@/apis/matches.types";
import type { Ntrp } from "@/apis/onboarding.types";
import type { PlayerProfile } from "@/apis/players.types";
import { seoulDateKey } from "@/features/player/format";
import { seoulHours } from "./time";

// 홈(매치 찾기) 목록의 필터와 정렬입니다.
// 거르기와 정렬은 DB 함수 list_home_matches가 하고, 아래 visibleHomeMatches는 Supabase가 없을 때 같은 기준으로 목 데이터를 거릅니다.

/** 처음 홈을 열 때: 추천순, 거르는 조건 없음 */
export const DEFAULT_HOME_FILTER: HomeFilter = {
  sort: "RECOMMENDED",
  dates: [],
  startHour: null,
  endHour: null,
  districts: [],
  formats: [],
  sameGenderOnly: false,
  ntrpMin: null,
  ntrpMax: null,
  rankingOnly: false,
};

/** 지난 날짜를 뺀 필터. 저장해 둔 날짜가 지나면 달력에서 풀 수 없고 목록도 비기 때문입니다. */
export function withoutPastDates(
  filter: HomeFilter,
  now = new Date(),
): HomeFilter {
  const today = seoulDateKey(now);
  const dates = filter.dates.filter((date) => date >= today);
  return dates.length === filter.dates.length ? filter : { ...filter, dates };
}

export const homeSortOptions: { value: HomeSort; label: string }[] = [
  { value: "RECOMMENDED", label: "추천순" },
  { value: "EARLIEST", label: "가장 빠른 순" },
];

/** 시간 휠: 시작 6~23시, 종료 7~24시(정각만) */
export const FIRST_START_HOUR = 6;
export const LAST_START_HOUR = 23;
export const LAST_END_HOUR = 24;

/** 일시 시트 달력은 오늘부터 60일까지 고를 수 있습니다. */
export const CALENDAR_DAYS = 60;
/** 날짜는 한 번에 14개까지 고릅니다. */
export const MAX_FILTER_DATES = 14;
/** 일시 시트에 저장하는 시간대는 4개까지입니다. */
export const MAX_SAVED_TIME_RANGES = 4;

/** 희망 플레이어 실력 슬라이더: 1.0 ~ 4.0+ */
export const NTRP_SLIDER = { min: 1, max: 4, step: 0.5 } as const;

/** 홈 필터와 추천순 계산에 쓰는 내 프로필 값 */
export type HomeViewer = Pick<
  PlayerProfile,
  "gender" | "ntrp" | "activityDistricts"
>;

/** "4.0+" -> 4 */
export function ntrpValue(ntrp: Ntrp | null) {
  return ntrp === null ? null : Number.parseFloat(ntrp);
}

/** 슬라이더 눈금 글자: 4는 "4.0+" */
export function formatSliderNtrp(value: number) {
  return value >= NTRP_SLIDER.max ? "4.0+" : value.toFixed(1);
}

/** 조건의 NTRP 범위를 슬라이더 값으로. 끝을 정하지 않았으면 슬라이더 양 끝 */
export function ntrpSliderValue({
  ntrpMin,
  ntrpMax,
}: Pick<HomeCondition, "ntrpMin" | "ntrpMax">): [number, number] {
  return [ntrpMin ?? NTRP_SLIDER.min, ntrpMax ?? NTRP_SLIDER.max];
}

/** 슬라이더 값을 필터 값으로. 양 끝은 "정하지 않음(null)"으로 저장합니다. */
export function ntrpFromSlider([min, max]: [number, number]) {
  return {
    ntrpMin: min <= NTRP_SLIDER.min ? null : min,
    ntrpMax: max >= NTRP_SLIDER.max ? null : max,
  };
}

/** 필터 칩 글자. 적용한 조건이 있으면 개수를 붙입니다. 예: "지역 1" */
export function chipLabel(name: string, count: number) {
  return count > 0 ? `${name} ${count}` : name;
}

/** 일시 칩: 고른 날짜 수 + 시간대(있으면 1) */
export function dateFilterCount(filter: HomeFilter) {
  return filter.dates.length + (filter.startHour === null ? 0 : 1);
}

/** 조건 칩: 고른 매치 유형 수 + 동성만 + 실력 범위 */
export function conditionFilterCount(condition: HomeCondition) {
  const ntrp = condition.ntrpMin !== null || condition.ntrpMax !== null ? 1 : 0;
  return condition.formats.length + (condition.sameGenderOnly ? 1 : 0) + ntrp;
}

function inNtrpRange(match: MatchCard, filter: HomeFilter) {
  const matchMin = match.ntrpMin ?? NTRP_SLIDER.min;
  const matchMax = match.ntrpMax ?? NTRP_SLIDER.max;
  const wantMin = filter.ntrpMin ?? NTRP_SLIDER.min;
  const wantMax = filter.ntrpMax ?? NTRP_SLIDER.max;
  return matchMin <= wantMax && matchMax >= wantMin;
}

function inTimeRange(match: MatchCard, filter: HomeFilter) {
  if (filter.startHour === null || filter.endHour === null) return true;
  return (
    seoulHours(match.startsAt) >= filter.startHour &&
    seoulHours(match.endsAt, match.startsAt) <= filter.endHour
  );
}

/** 자리가 남았고 신청 마감 전인 매치만 남기고, 필터 조건으로 거릅니다. */
export function filterHomeMatches(
  matches: MatchCard[],
  filter: HomeFilter,
  viewer: HomeViewer | null,
  now = Date.now(),
) {
  return matches.filter(
    (match) =>
      match.activeCount < match.capacity &&
      new Date(match.recruitClosesAt).getTime() > now &&
      (filter.dates.length === 0 ||
        filter.dates.includes(seoulDateKey(new Date(match.startsAt)))) &&
      inTimeRange(match, filter) &&
      (filter.districts.length === 0 ||
        filter.districts.includes(match.courtDistrict)) &&
      (filter.formats.length === 0 || filter.formats.includes(match.format)) &&
      (!filter.sameGenderOnly ||
        (match.sameGenderOnly &&
          viewer?.gender != null &&
          match.hostGender === viewer.gender)) &&
      inNtrpRange(match, filter) &&
      (!filter.rankingOnly || match.matchType === "RANKING"),
  );
}

/** 추천순에서 앞세우는 매치인지: 코트가 내 활동 지역, 모집 NTRP 범위에 내 NTRP. 앞세우면 0, 아니면 1 */
function recommendRanks(match: MatchCard, viewer: HomeViewer | null) {
  const myNtrp = ntrpValue(viewer?.ntrp ?? null);
  const inArea = viewer?.activityDistricts.includes(match.courtDistrict);
  const inNtrp =
    myNtrp !== null &&
    // NTRP를 정하지 않은 매치는 앞세우지 않습니다.
    (match.ntrpMin !== null || match.ntrpMax !== null) &&
    myNtrp >= (match.ntrpMin ?? NTRP_SLIDER.min) &&
    myNtrp <= (match.ntrpMax ?? NTRP_SLIDER.max);
  return [inArea ? 0 : 1, inNtrp ? 0 : 1];
}

/** 추천순: 활동 지역 → NTRP → 시작이 빠른 순 → 매치 id. 가장 빠른 순: 시작이 빠른 순 → 매치 id */
export function sortHomeMatches(
  matches: MatchCard[],
  sort: HomeSort,
  viewer: HomeViewer | null,
) {
  const sorted = matches.map((match) => ({
    match,
    ranks: sort === "EARLIEST" ? [0, 0] : recommendRanks(match, viewer),
  }));
  sorted.sort(
    (a, b) =>
      a.ranks[0] - b.ranks[0] ||
      a.ranks[1] - b.ranks[1] ||
      a.match.startsAt.localeCompare(b.match.startsAt) ||
      a.match.id.localeCompare(b.match.id),
  );
  return sorted.map(({ match }) => match);
}

export function visibleHomeMatches(
  matches: MatchCard[],
  filter: HomeFilter,
  viewer: HomeViewer | null,
) {
  return sortHomeMatches(
    filterHomeMatches(matches, filter, viewer),
    filter.sort,
    viewer,
  );
}
