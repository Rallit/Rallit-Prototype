import { useLocation, useNavigate } from "react-router";
import { NoticeCard } from "@/components/common/NoticeCard";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { MATCH_STATUS_PATH } from "@/features/player/paths";

// 결과 입력 · 결과 확인 · 결과 수정 요청. 다음 작업(PR 6)에서 채웁니다.
// 매치 현황의 결과 카드에서 들어옵니다.
export default function MatchResultPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const title = location.pathname.endsWith("/confirm")
    ? "결과 확인"
    : location.pathname.endsWith("/correction")
      ? "결과 수정 요청"
      : "결과 입력";

  return (
    <PageLayout
      background="weak"
      header={
        <Header
          variant="subpage"
          title={title}
          tone="strong"
          onBack={() =>
            location.key === "default"
              ? void navigate(MATCH_STATUS_PATH)
              : void navigate(-1)
          }
        />
      }
    >
      <div className="pt-inset-large">
        <NoticeCard
          title={`${title} 화면은 준비 중이에요`}
          description="세트 스코어 입력, 상대 확인, 이의 제기와 수정 요청 화면이 곧 들어와요"
        />
      </div>
    </PageLayout>
  );
}
