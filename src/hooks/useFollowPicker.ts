import { useDeferredValue, useState } from "react";
import {
  followPlayer,
  listFollowedIds,
  searchFollowCandidates,
  unfollowPlayer,
} from "@/apis/follows";
import type { FollowCandidate } from "@/apis/follows.types";
import { errorMessage } from "@/features/player/format";
import { useAsyncResource } from "./useAsyncResource";

/**
 * 관심 플레이어 추가 시트의 상태: 열기·닫기, 닉네임 검색, 후보 목록, 별 눌러 추가·해제.
 * 추가·해제를 저장할 때마다 onChanged를 불러 화면의 관심 플레이어 목록을 다시 읽게 합니다.
 */
export function useFollowPicker(myUserId: string, onChanged: () => void) {
  const [session, setSession] = useState(0);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const keyword = useDeferredValue(query.trim());
  const [candidates, reloadCandidates] = useAsyncResource(
    open ? `${session}:${keyword}` : null,
    () => searchFollowCandidates(keyword, myUserId),
  );
  const [followed, reloadFollowed] = useAsyncResource(
    open ? `${session}` : null,
    () => listFollowedIds(),
  );
  // 검색어를 바꾸는 동안에는 앞 결과를 그대로 보여 줍니다(글자마다 깜빡이지 않게).
  const [shownCandidates, setShownCandidates] = useState<
    FollowCandidate[] | null
  >(null);
  if (candidates.status === "ready" && candidates.data !== shownCandidates) {
    setShownCandidates(candidates.data);
  }
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [pending, setPending] = useState<string[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);

  const followedIds = followed.status === "ready" ? followed.data : [];
  const isFollowed = (userId: string) =>
    overrides[userId] ?? followedIds.includes(userId);

  async function toggle(candidate: FollowCandidate) {
    const { userId } = candidate;
    if (pending.includes(userId) || followed.status !== "ready") return;
    const next = !isFollowed(userId);
    setPending((current) => [...current, userId]);
    setSaveError(null);
    setOverrides((current) => ({ ...current, [userId]: next }));
    try {
      await (next ? followPlayer(userId) : unfollowPlayer(userId));
      onChanged();
    } catch (caught) {
      setOverrides((current) => ({ ...current, [userId]: !next }));
      setSaveError(errorMessage(caught));
    } finally {
      setPending((current) => current.filter((id) => id !== userId));
    }
  }

  const loadError =
    candidates.status === "error"
      ? candidates.message
      : followed.status === "error"
        ? followed.message
        : null;
  const status =
    loadError !== null
      ? "error"
      : followed.status === "ready" && shownCandidates !== null
        ? "ready"
        : "loading";

  return {
    openPicker() {
      setSession((current) => current + 1);
      setQuery("");
      setOverrides({});
      setShownCandidates(null);
      setSaveError(null);
      setOpen(true);
    },
    sheetProps: {
      open,
      onClose: () => setOpen(false),
      query,
      onQueryChange: setQuery,
      status,
      errorMessage: loadError,
      onRetry: () => {
        if (candidates.status === "error") reloadCandidates();
        if (followed.status === "error") reloadFollowed();
      },
      candidates: shownCandidates ?? [],
      isFollowed,
      isPending: (userId: string) => pending.includes(userId),
      onToggle: (candidate: FollowCandidate) => void toggle(candidate),
      saveError,
    } as const,
  };
}
