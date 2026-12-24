import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useNavigationType } from "react-router";
import { listHomeMatches } from "@/apis/home";
import type { HomeFilter } from "@/apis/home.types";
import type { MatchCard } from "@/apis/matches.types";
import {
  recallHomeList,
  rememberHomeFilter,
  rememberHomeList,
} from "@/features/home/session";

/**
 * - loading: 첫 쪽을 불러오는 중, error: 첫 쪽을 불러오지 못함
 * - ready: 보여 줄 목록이 있음
 * - loadingMore, moreError: 목록 아래에서 다음 쪽을 불러오는 중, 불러오지 못함
 */
export type HomeMatchesStatus =
  "loading" | "error" | "ready" | "loadingMore" | "moreError";

type HomeMatchList = {
  key: string;
  /** 첫 쪽을 불러온 차례. 같은 필터로 다시 불러온 목록과 구분합니다. */
  run: number;
  /** 첫 쪽을 불러온 시각 */
  loadedAt: number;
  status: Exclude<HomeMatchesStatus, "loading">;
  matches: MatchCard[];
  hasMore: boolean;
};

function listKey(userId: string, attempt: number, filter: HomeFilter) {
  return JSON.stringify([userId, attempt, filter]);
}

/**
 * 홈 목록을 10개씩 불러와 이어 붙입니다. 필터나 정렬이 바뀌면 처음부터 다시 불러옵니다.
 * 다른 화면에 갔다가 뒤로 가기로 돌아오면 보던 목록을 그대로 보여 줘 스크롤 위치가 유지됩니다.
 * filter가 null이면(저장한 필터를 읽는 중) 기다립니다.
 */
export function useHomeMatches(userId: string, filter: HomeFilter | null) {
  const [attempt, setAttempt] = useState(0);
  const returning = useNavigationType() === "POP";
  const [list, setList] = useState<HomeMatchList | null>(() => {
    if (!returning || !userId || !filter) return null;
    const key = listKey(userId, 0, filter);
    const kept = recallHomeList(key);
    return kept && { key, run: 0, status: "ready", ...kept };
  });
  const lastRun = useRef(0);
  // 되살린 목록의 key. 필터가 한 번이라도 바뀌면 비워서 다시 불러오게 합니다.
  const restoredKey = useRef(list?.key ?? null);
  // 지금 불러오는 다음 쪽. 바닥에 여러 번 닿아도 같은 쪽을 두 번 부르지 않게 합니다.
  const loadingAfter = useRef<string | null>(null);

  const key = userId && filter ? listKey(userId, attempt, filter) : null;
  const current = list && list.key === key ? list : null;

  const loadPage = useEffectEvent((after: string | null) =>
    filter
      ? listHomeMatches(userId, filter, after)
      : Promise.resolve({ matches: [], hasMore: false }),
  );

  useEffect(() => {
    if (key === null || key === restoredKey.current) return;
    restoredKey.current = null;
    lastRun.current += 1;
    const run = lastRun.current;
    let ignore = false;
    loadPage(null).then(
      (page) => {
        if (ignore) return;
        setList({ key, run, loadedAt: Date.now(), status: "ready", ...page });
      },
      () => {
        if (ignore) return;
        setList({
          key,
          run,
          loadedAt: Date.now(),
          status: "error",
          matches: [],
          hasMore: false,
        });
      },
    );
    return () => {
      ignore = true;
    };
  }, [key]);

  const remember = useEffectEvent(() => {
    if (!filter || !current || current.status === "error") return;
    rememberHomeFilter(userId, filter);
    rememberHomeList(listKey(userId, 0, filter), {
      matches: current.matches,
      hasMore: current.hasMore,
      loadedAt: current.loadedAt,
    });
  });

  useEffect(() => remember(), [list]);

  function loadMore() {
    const after = current?.matches.at(-1)?.id;
    if (!filter || !current?.hasMore || !after) return;
    const request = `${current.run}:${after}`;
    if (loadingAfter.current === request) return;
    loadingAfter.current = request;

    // 기다리는 동안 첫 쪽부터 다시 불러왔으면(run이 다르면) 결과를 버립니다.
    const update = (change: (before: HomeMatchList) => HomeMatchList) =>
      setList((before) =>
        before?.run === current.run ? change(before) : before,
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
