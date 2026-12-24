import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import inboxIcon from "../../assets/icons/inbox.svg";
import sendIcon from "../../assets/icons/send.svg";
import { listMyProposals } from "@/apis/proposals";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { TabLayout } from "@/components/common/TabLayout";
import { FindPlayersBanner } from "@/components/player/FindPlayersBanner";
import { PlayerTabHeader } from "@/components/player/PlayerTabHeader";
import { ProposalCountCard } from "@/components/player/ProposalCountCard";
import {
  MATCHING_PLAYERS_PATH,
  RECEIVED_PROPOSALS_PATH,
  SENT_PROPOSALS_PATH,
  readSocialToast,
} from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

// 플레이어 탭 > 소셜 (PLY-01-01)
// [플레이어 찾기] 배너와 '나의 제안'(받은 제안 응답 대기 수, 보낸 제안 수) 카드가 있습니다.
export default function PlayerSocialPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(userId || null, listMyProposals);
  // 매치 제안을 보내고 돌아올 때 경로 상태로 넘긴 토스트(PLY-02-04)를 띄웁니다.
  const [toast, setToast] = useState<PageToastState>(() =>
    readSocialToast(location.state),
  );
  const hasRouteToast = readSocialToast(location.state) !== null;

  useEffect(() => {
    // 새로고침이나 뒤로 가기로 같은 토스트가 다시 뜨지 않게 경로 상태를 비웁니다.
    if (hasRouteToast) void navigate(".", { replace: true, state: null });
  }, [hasRouteToast, navigate]);

  const proposals = resource.status === "ready" ? resource.data : null;
  // 전체보기 화면의 "전체 N건"과 같은 수입니다.
  const receivedCount = proposals
    ? proposals.filter((item) => item.direction === "RECEIVED").length
    : null;
  const sentCount = proposals
    ? proposals.filter((item) => item.direction === "SENT").length
    : null;

  return (
    <TabLayout header={<PlayerTabHeader />}>
      <div className="flex flex-col gap-unit-20 pt-inset-medium pb-inset-extra-large">
        <FindPlayersBanner to={MATCHING_PLAYERS_PATH} />

        <section className="flex flex-col gap-small">
          <h2 className="typography-headline-bold m-0 text-fg-neutral-default">
            나의 제안
          </h2>
          {resource.status === "error" ? (
            <StatusMessage
              kind="error"
              message={`제안을 불러오지 못했어요. ${resource.message}`}
              onRetry={reload}
            />
          ) : (
            <div className="flex gap-small">
              <ProposalCountCard
                to={RECEIVED_PROPOSALS_PATH}
                icon={inboxIcon}
                label="받은 제안"
                count={receivedCount}
              />
              <ProposalCountCard
                to={SENT_PROPOSALS_PATH}
                icon={sendIcon}
                label="보낸 제안"
                count={sentCount}
              />
            </div>
          )}
        </section>
      </div>
      <PageToast toast={toast} onDismiss={() => setToast(null)} />
    </TabLayout>
  );
}
