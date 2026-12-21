import type { CourtPlace, GeoPoint } from "@/apis/courts.types";

// 코트 찾기 시트의 계산과 글자입니다.

/** 근처 코트를 한 번에 몇 곳씩 보여 줄지([더보기]를 누를 때마다 더 보여 줍니다) */
export const NEARBY_PAGE_SIZE = 3;

/**
 * 근처 코트 목록 상태.
 * denied: 위치 권한이 꺼져 있음(켜는 법 안내), unavailable: 권한은 있지만 위치를 얻지 못함(다시 시도)
 */
export type NearbyCourts =
  | { status: "locating" }
  | { status: "denied" }
  | { status: "unavailable" }
  | { status: "ready"; courts: CourtPlace[] }
  | { status: "error"; message: string };

/** 코트 이름 검색 결과. keyword는 이 결과를 찾은 검색어입니다. */
export type CourtSearchResult =
  | { keyword: string; status: "ready"; courts: CourtPlace[] }
  | { keyword: string; status: "error"; message: string };

/** 코트 이름을 등록할 때 글자 수 */
export const COURT_NAME_MIN_LENGTH = 2;
export const COURT_NAME_MAX_LENGTH = 30;

/** 코트 줄에 보여 줄 주소. "서울 서초구 ..."에서 "서울"을 떼고, 주소가 없으면 자치구만 보여 줍니다. */
export function formatCourtAddress(court: CourtPlace) {
  if (!court.address) return court.district;
  return court.address.replace(/^서울(특별시)?\s+/, "");
}

/** 검색어 비교용: 띄어쓰기를 빼고 소문자로 */
export function normalizeSearchText(text: string) {
  return text.replace(/\s+/g, "").toLowerCase();
}

/** 코트 이름이 같은지(띄어쓰기 무시) */
export function isSameCourtName(left: string, right: string) {
  return normalizeSearchText(left) === normalizeSearchText(right);
}

/** 두 위치 사이의 직선거리(미터) */
export function distanceMeters(from: GeoPoint, to: GeoPoint) {
  const radius = 6_371_000;
  const toRadians = (degree: number) => (degree * Math.PI) / 180;
  const latitudeDelta = toRadians(to.latitude - from.latitude);
  const longitudeDelta = toRadians(to.longitude - from.longitude);
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 2 * radius * Math.asin(Math.sqrt(a));
}

/** 내 위치에서 가까운 순. 좌표가 없는 코트는 뒤에 둡니다. */
export function sortByDistance(courts: CourtPlace[], from: GeoPoint) {
  const distance = (court: CourtPlace) =>
    court.latitude === null || court.longitude === null
      ? Number.POSITIVE_INFINITY
      : distanceMeters(from, {
          latitude: court.latitude,
          longitude: court.longitude,
        });
  return [...courts].sort(
    (left, right) =>
      distance(left) - distance(right) || left.name.localeCompare(right.name),
  );
}
