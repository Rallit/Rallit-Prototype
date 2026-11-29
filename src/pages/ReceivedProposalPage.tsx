import { useLocation, useNavigate } from "react-router";
import { NoticeCard } from "@/components/common/NoticeCard";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { PLAYER_SOCIAL_PATH } from "@/features/player/paths";

// 받은 제안 상세. 다음 작업(PR 3)에서 채웁니다. 지금은 소셜 화면의 카드에서 수락·거절할 수 있어요.
export default function ReceivedProposalPage() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <PageLayout
      background="weak"
      header={
        <Header
          variant="subpage"
          title="받은 제안"
          tone="strong"
          onBack={() =>
            location.key === "default"
              ? void navigate(PLAYER_SOCIAL_PATH)
              : void navigate(-1)
          }
        />
      }
    >
      <div className="pt-inset-large">
        <NoticeCard
          title="받은 제안 상세는 준비 중이에요"
          description="지금은 소셜 화면의 카드에서 바로 수락하거나 거절할 수 있어요"
        />
      </div>
    </PageLayout>
  );
}
