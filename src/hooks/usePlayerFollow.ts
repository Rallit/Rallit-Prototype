import { useState } from "react";
import { followPlayer, isFollowing, unfollowPlayer } from "@/apis/follows";
import { errorMessage } from "@/features/player/format";
import { useAsyncResource } from "./useAsyncResource";

/**
 * 한 플레이어를 관심 플레이어로 골랐는지 읽고, 추가·해제합니다.
 * 누르면 바로 바뀐 모양을 보여 주고, 저장하지 못하면 되돌린 뒤 error에 문구를 넣고 onError를 부릅니다.
 * 처음 읽기에 실패했으면 누를 때 다시 읽습니다.
 */
export function usePlayerFollow(
  userId: string,
  onError?: (message: string) => void,
) {
  const [resource, reload] = useAsyncResource(userId, () =>
    isFollowing(userId),
  );
  const [override, setOverride] = useState<{
    userId: string;
    following: boolean;
  } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loaded = resource.status === "ready" ? resource.data : null;
  const following =
    override?.userId === userId ? override.following : (loaded ?? false);

  async function toggle() {
    if (resource.status === "error") {
      reload();
      return;
    }
    if (pending || resource.status !== "ready") return;
    const next = !following;
    setPending(true);
    setError(null);
    setOverride({ userId, following: next });
    try {
      await (next ? followPlayer(userId) : unfollowPlayer(userId));
    } catch (caught) {
      const message = errorMessage(caught);
      setOverride({ userId, following: !next });
      setError(message);
      onError?.(message);
    } finally {
      setPending(false);
    }
  }

  return {
    following,
    loading: resource.status === "loading",
    pending,
    error,
    toggle,
  };
}
