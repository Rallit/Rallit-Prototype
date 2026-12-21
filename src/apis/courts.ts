import { supabase } from "@/lib/supabase";
import { mockCourtPlaces } from "@/mocks/courts";
import {
  isSameCourtName,
  normalizeSearchText,
  sortByDistance,
} from "@/features/match-create/court";
import type {
  CourtPlace,
  CourtRegistrationInput,
  GeoPoint,
} from "./courts.types";

// 코트 찾기(카카오 로컬 검색 대신 courts 테이블)를 읽고 씁니다.
// Supabase가 연결되지 않았으면 목 데이터로 동작하고, 새로고침하면 등록한 코트가 사라집니다.

/** courts 테이블과 코트 찾기 함수가 돌려주는 한 행입니다. */
type CourtPlaceRow = {
  id: string;
  name: string;
  district: string;
  address: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
};

const COURT_PLACE_COLUMNS = "id, name, district, address, latitude, longitude";

function toCoordinate(value: number | string | null) {
  if (value === null) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function toCourtPlace(row: CourtPlaceRow): CourtPlace {
  return {
    id: row.id,
    name: row.name,
    district: row.district,
    address: row.address,
    latitude: toCoordinate(row.latitude),
    longitude: toCoordinate(row.longitude),
  };
}

let mockCourts = [...mockCourtPlaces];

/** 전체 코트(이름순) */
export async function listCourtPlaces(): Promise<CourtPlace[]> {
  if (!supabase) {
    return [...mockCourts].sort((left, right) =>
      left.name.localeCompare(right.name),
    );
  }

  const { data, error } = await supabase
    .from("courts")
    .select(COURT_PLACE_COLUMNS)
    .order("name");
  if (error) throw error;
  return (data as CourtPlaceRow[]).map(toCourtPlace);
}

/** 코트 이름·지역·주소로 찾기(띄어쓰기 무시) */
export async function searchCourts(query: string): Promise<CourtPlace[]> {
  const keyword = normalizeSearchText(query);
  if (!keyword) return [];

  if (!supabase) {
    return mockCourts
      .filter((court) =>
        [court.name, court.district, court.address ?? ""].some((text) =>
          normalizeSearchText(text).includes(keyword),
        ),
      )
      .sort(
        (left, right) =>
          Number(normalizeSearchText(right.name).startsWith(keyword)) -
            Number(normalizeSearchText(left.name).startsWith(keyword)) ||
          left.name.localeCompare(right.name),
      );
  }

  const { data, error } = await supabase.rpc("search_courts", {
    p_query: query,
  });
  if (error) throw error;
  return (data as CourtPlaceRow[]).map(toCourtPlace);
}

/** 내 위치에서 가까운 순으로 코트 목록 */
export async function listNearbyCourts(point: GeoPoint): Promise<CourtPlace[]> {
  if (!supabase) return sortByDistance(mockCourts, point);

  const { data, error } = await supabase.rpc("list_nearby_courts", {
    p_latitude: point.latitude,
    p_longitude: point.longitude,
    p_limit: 50,
  });
  if (error) throw error;
  return (data as CourtPlaceRow[]).map(toCourtPlace);
}

/** 찾는 코트가 없을 때 코트 등록. 이름이 같은 코트가 있으면 그 코트를 돌려줍니다. */
export async function registerCourt(
  input: CourtRegistrationInput,
): Promise<CourtPlace> {
  if (!supabase) {
    const name = input.name.trim().replace(/\s+/g, " ");
    const existing = mockCourts.find((court) =>
      isSameCourtName(court.name, name),
    );
    if (existing) return existing;
    const court: CourtPlace = {
      id: `mock-court-${mockCourts.length + 1}`,
      name,
      district: input.district,
      address: null,
      latitude: null,
      longitude: null,
    };
    mockCourts = [...mockCourts, court];
    return court;
  }

  const { data, error } = await supabase
    .rpc("register_court", { p_name: input.name, p_district: input.district })
    .single<CourtPlaceRow>();
  if (error) throw error;
  return toCourtPlace(data);
}
