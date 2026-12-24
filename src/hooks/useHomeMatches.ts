import { useEffect, useEffectEvent, useRef, useState } from "react";
import { listHomeMatches } from "@/apis/home";
import type { HomeFilter } from "@/apis/home.types";
import type { MatchCard } from "@/apis/matches.types";

/**
 * - loading: 첫 쪽을 불러오는 중, error: 첫 쪽을 불러오지 못함
 * - ready: 보여 줄 목록이 있음
 * - loadingMore, moreError: 목록 아래에서 다음 쪽을 불러오는 중, 불러오지 못함
 */
export type HomeMatchesStatus =
  "loading" | "error" | "ready" | "loadingMore" | "moreError";

type HomeMatchList = {
  key: string;
  status: Exclude<HomeMatchesStatus, "loading">;
  matches: MatchCard[];
  hasMore: boolean;
};

/**
 * 홈 목록을 10개씩 불러와 이어 붙입니다. 필터나 정렬이 바뀌면 처음부터 다시 불러옵니다.
 * filter가 null이면(저장한 필터를 읽는 중) 기다립니다.
 */
export function useHomeMatches(userId: string, filter: HomeFilter | null) {
  const [attempt, setAttempt] = useState(0);
  const [list, setList] = useState<HomeMatchList | null>(null);
  // 지금 불러오는 다음 쪽. 바닥에 여러 번 닿아도 같은 쪽을 두 번 부르지 않게 합니다.
  const loadingAfter = useRef<string | null>(null);

  const key =
    userId && filter ? JSON.stringify([userId, attempt, filter]) : null;
  const current = list && list.key === key ? list : null;

  const loadPage = useEffectEvent((after: string | null) =>
    filter
      ? listHomeMatches(userId, filter, after)
      : Promise.resolve({ matches: [], hasMore: false }),
  );

  useEffect(() => {
    if (key === null) return;
    let ignore = false;
    loadPage(null).then(
      (page) => {
        if (!ignore) setList({ key, status: "ready", ...page });
      },
      () => {
        if (!ignore) {
          setList({ key, status: "error", matches: [], hasMore: false });
        }
      },
    );
    return () => {
      ignore = true;
    };
  }, [key]);

  function loadMore() {
    const after = current?.matches.at(-1)?.id;
    if (!filter || !current?.hasMore || !after) return;
    const request = `${current.key}:${after}`;
    if (loadingAfter.current === request) return;
    loadingAfter.current = request;

    // 기다리는 동안 필터가 바뀌었으면(key가 다르면) 결과를 버립니다.
    const update = (change: (before: HomeMatchList) => HomeMatchList) =>
      setList((before) =>
        before && before.key === current.key ? change(before) : before,
      );
    update((before) => ({ ...before, status: "loadingMore" }));
    listHomeMatches(userId, filter, after).then(
      (page) =>
        update((before) => {
          const seen = new Set(before.matches.map((match) => match.id));
          return {
            ...before,
            status: "ready",
            matches: [
              ...before.matches,
              ...page.matches.filter((match) => !seen.has(match.id)),
            ],
            hasMore: page.hasMore,
          };
        }),
      () => {
        loadingAfter.current = null;
        update((before) => ({ ...before, status: "moreError" }));
      },
    );
  }

  const status: HomeMatchesStatus = current?.status ?? "loading";
  return {
    status,
    matches: current?.matches ?? [],
    hasMore: current?.hasMore ?? false,
    loadMore,
    /** 첫 쪽부터 다시 불러옵니다. */
    reload: () => setAttempt((count) => count + 1),
  };
}
