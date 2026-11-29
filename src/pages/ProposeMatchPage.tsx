import { useLocation, useNavigate, useSearchParams } from "react-router";
import { NoticeCard } from "@/components/common/NoticeCard";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { PLAYER_SOCIAL_PATH } from "@/features/player/paths";

// 경기 제안 시트. 다음 작업(PR 3)에서 채웁니다.
// 랭킹 매치 상대 찾기에서 들어오면 ?ranking=1이 붙어 '랭킹 매치로 제안'을 켠 채로 엽니다.
export default function ProposeMatchPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const ranking = searchParams.get("ranking") === "1";

  return (
    <PageLayout
      background="weak"
      header={
        <Header
          variant="subpage"
          title="경기 제안"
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
          title="경기 제안 시트는 준비 중이에요"
          description={
            ranking
              ? "랭킹 매치로 제안하는 화면이 곧 들어와요"
              : "일시, 코트, 경기 방식, 참가비를 채워 제안하는 화면이 곧 들어와요"
          }
        />
      </div>
    </PageLayout>
  );
}
