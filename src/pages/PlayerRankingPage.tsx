import { useNavigate } from "react-router";
import { NoticeCard } from "@/components/common/NoticeCard";
import { TabLayout } from "@/components/common/TabLayout";
import { PlayerTabSwitch } from "@/components/player/PlayerTabSwitch";
import { TextButton } from "@/design-system/TextButton";

// 플레이어 탭 > 랭킹. 플레이어 랭킹 화면은 다음 작업(PR 5)에서 채웁니다.
// 그전까지는 이미 있는 목 데이터 랭킹 화면(/ranking)으로 가는 길을 둡니다.
export default function PlayerRankingPage() {
  const navigate = useNavigate();

  return (
    <TabLayout title="플레이어">
      <div className="flex flex-col gap-inset-extra-large pt-inset-small pb-inset-extra-large">
        <PlayerTabSwitch />
        <NoticeCard
          title="플레이어 랭킹은 준비 중이에요"
          description="이번 주·이번 달 순위와 랭킹 매치 상대 찾기가 곧 들어와요"
        >
          <TextButton
            label="목 데이터 랭킹 화면 보기"
            onClick={() => void navigate("/ranking")}
          />
        </NoticeCard>
      </div>
    </TabLayout>
  );
}
