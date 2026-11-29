import { useNavigate } from "react-router";
import { NoticeCard } from "@/components/common/NoticeCard";
import { TabLayout } from "@/components/common/TabLayout";
import { TextButton } from "@/design-system/TextButton";
import { PROFILE_SETUP_PATH } from "@/features/player/paths";
import { useAuthContext } from "@/hooks/useAuthContext";

// 마이 탭. 이번 범위가 아니라 최소 안내만 둡니다.
// 로그아웃 버튼은 다른 계정으로 로그인·온보딩을 다시 시험해 보기 위한 것입니다.
export default function MyPage() {
  const navigate = useNavigate();
  const { logout } = useAuthContext();

  return (
    <TabLayout title="마이">
      <div className="flex flex-col gap-medium pt-inset-small pb-inset-extra-large">
        <NoticeCard
          title="마이 화면은 준비 중이에요"
          description="프로필과 경기 제안 받기 설정은 지금은 프로필 완성 화면에서 바꿀 수 있어요"
        >
          <TextButton
            label="프로필 완성 화면으로"
            onClick={() => void navigate(PROFILE_SETUP_PATH)}
          />
        </NoticeCard>
        <div className="flex justify-center">
          <TextButton label="로그아웃" onClick={() => void logout()} />
        </div>
      </div>
    </TabLayout>
  );
}
