import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { listMyProposals } from "@/apis/proposals";
import { StatusMessage } from "@/components/common/StatusMessage";
import { SentProposalList } from "@/components/player/SentProposalList";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { PLAYER_SOCIAL_PATH, playerProfilePath } from "@/features/player/paths";
import { proposalsOf } from "@/features/social/format";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

/** 한 번에 더 보여 줄 줄 수 (무한 스크롤) */
const PAGE_SIZE = 6;

// 보낸 제안 전체보기 (PLY-01-04)
// 응답 대기는 마감이 가까운 순으로 위에, 끝난 제안(수락, 거절, 기한 만료, 취소)은 최근에 끝난 순으로 아래에 둡니다.
// 수락된 뒤 매치가 취소됐으면 "취소"입니다(DB 함수가 매치 상태를 함께 봅니다). 아래로 내리면 6개씩 더 보여 줍니다.
// 거절되거나 만료된 제안은 7일 뒤 목록에서 사라집니다(DB 함수가 거릅니다).
export default function SentProposalsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(userId || null, listMyProposals);
  const [now] = useState(() => Date.now());
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const proposals =
    resource.status === "ready" ? proposalsOf(resource.data, "SENT", now) : [];
  const hasMore = visibleCount < proposals.length;

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisibleCount((count) => count + PAGE_SIZE);
      }
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, visibleCount]);

  return (
    <PageLayout
      background="weak"
      header={
        <Header
          variant="subpage"
          title="보낸 제안"
          onBack={() =>
            location.key === "default"
              ? void navigate(PLAYER_SOCIAL_PATH)
              : void navigate(-1)
          }
        />
      }
    >
      <div className="flex flex-col gap-medium pt-inset-large pb-inset-extra-large">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`보낸 제안을 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}
        {resource.status === "ready" && (
          <>
            <p className="typography-label-r-regular m-0 flex gap-micro text-fg-neutral-tertiary">
              <span>전체</span>
              <span>{proposals.length}건</span>
            </p>
            {proposals.length === 0 ? (
              <p className="typography-body-regular m-0 rounded-lg bg-neutral-default px-inset-large py-inset-extra-large text-center break-keep text-fg-neutral-tertiary">
                보낸 제안이 없어요
              </p>
            ) : (
              <div className="flex flex-col gap-small">
                <SentProposalList
                  proposals={proposals.slice(0, visibleCount)}
                  now={now}
                  profilePath={playerProfilePath}
                />
                {hasMore && <div ref={sentinelRef} className="h-px" />}
                <p className="typography-caption-r-regular m-0 break-keep text-fg-neutral-subtle">
                  거절되거나 만료된 제안은 7일 뒤 목록에서 사라져요
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </PageLayout>
  );
}
