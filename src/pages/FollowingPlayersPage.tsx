import { useNavigate } from "react-router";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";

// 관심 플레이어 화면 자리입니다. 화면은 T5 작업에서 채웁니다.
export default function FollowingPlayersPage() {
  const navigate = useNavigate();

  return (
    <PageLayout
      header={
        <Header
          variant="subpage"
          title="플레이어"
          onBack={() => void navigate(-1)}
        />
      }
    >
      <p className="typography-body-regular text-fg-neutral-secondary">
        준비 중인 화면이에요
      </p>
    </PageLayout>
  );
}
