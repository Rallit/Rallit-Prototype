import { useNavigate } from "react-router";
import { NoticeCard } from "@/components/common/NoticeCard";
import { TabLayout } from "@/components/common/TabLayout";
import { ActionButton } from "@/design-system/ActionButton";
import { PLAYER_SOCIAL_PATH } from "@/features/player/paths";

// 온보딩을 마치면 오는 서비스 홈(하단 탭의 홈)입니다. 이번 범위가 아니라 최소 안내만 둡니다.
// 로그아웃은 마이 탭에 있습니다.
export default function HomePage() {
  const navigate = useNavigate();

  return (
    <TabLayout title="홈">
      <div className="pt-inset-small pb-inset-extra-large">
        <NoticeCard
          title="홈 화면은 준비 중이에요"
          description="플레이어 탭에서 나와 맞는 플레이어를 찾고 경기를 제안해 보세요"
        >
          <ActionButton
            className="mt-inset-small"
            onClick={() => void navigate(PLAYER_SOCIAL_PATH)}
          >
            플레이어 탭으로
          </ActionButton>
        </NoticeCard>
      </div>
    </TabLayout>
  );
}
