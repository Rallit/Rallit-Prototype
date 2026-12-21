import { useEffect, useState } from "react";
import { listNearbyCourts, searchCourts } from "@/apis/courts";
import type {
  CourtSearchResult,
  NearbyCourts,
} from "@/features/match-create/court";
import { errorMessage } from "@/features/player/format";

// 코트 찾기 시트(HOME-03-06)가 보여 줄 근처 코트와 검색 결과를 불러옵니다.
// 시트가 열릴 때마다 검색어를 비우고 위치를 다시 찾습니다.
// 내 위치는 브라우저 안에서 거리 계산에만 쓰고 서버로 보내지 않습니다.

const SEARCH_DELAY_MS = 250;

function initialNearby(): NearbyCourts {
  return "geolocation" in navigator
    ? { status: "locating" }
    : { status: "denied" };
}

export function useCourtSearch(active: boolean) {
  const [query, setQuery] = useState("");
  const [nearby, setNearby] = useState<NearbyCourts>(initialNearby);
  const [search, setSearch] = useState<CourtSearchResult | null>(null);
  const [locateAttempt, setLocateAttempt] = useState(0);
  const [wasActive, setWasActive] = useState(active);
  const keyword = query.trim();

  // 시트를 다시 열면 처음 상태로 돌립니다.
  if (wasActive !== active) {
    setWasActive(active);
    if (active) {
      setQuery("");
      setNearby(initialNearby());
      setSearch(null);
    }
  }

  useEffect(() => {
    if (!active || !("geolocation" in navigator)) return;
    let ignore = false;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (ignore) return;
        listNearbyCourts({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }).then(
          (courts) => {
            if (!ignore) setNearby({ status: "ready", courts });
          },
          (error: unknown) => {
            if (!ignore) {
              setNearby({ status: "error", message: errorMessage(error) });
            }
          },
        );
      },
      (error) => {
        if (ignore) return;
        setNearby(
          error.code === error.PERMISSION_DENIED
            ? { status: "denied" }
            : { status: "unavailable" },
        );
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
    return () => {
      ignore = true;
    };
  }, [active, locateAttempt]);

  useEffect(() => {
    if (!active || !keyword) return;
    let ignore = false;
    const timer = window.setTimeout(() => {
      searchCourts(keyword).then(
        (courts) => {
          if (!ignore) setSearch({ keyword, status: "ready", courts });
        },
        (error: unknown) => {
          if (!ignore) {
            setSearch({
              keyword,
              status: "error",
              message: errorMessage(error),
            });
          }
        },
      );
    }, SEARCH_DELAY_MS);
    return () => {
      ignore = true;
      window.clearTimeout(timer);
    };
  }, [active, keyword]);

  function retryNearby() {
    setNearby({ status: "locating" });
    setLocateAttempt((attempt) => attempt + 1);
  }

  return { query, setQuery, nearby, retryNearby, search };
}
