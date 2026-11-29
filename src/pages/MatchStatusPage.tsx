import { NoticeCard } from "@/components/common/NoticeCard";
import { TabLayout } from "@/components/common/TabLayout";

// 매치 현황 탭. 참여 대기, 매치 목록, 결과 입력 카드는 다음 작업(PR 4)에서 채웁니다.
export default function MatchStatusPage() {
  return (
    <TabLayout title="매치 현황">
      <div className="pt-inset-small pb-inset-extra-large">
        <NoticeCard
          title="매치 현황은 준비 중이에요"
          description="입금 대기, 수락 대기, 내 매치 일정이 곧 여기에 들어와요"
        />
      </div>
    </TabLayout>
  );
}
