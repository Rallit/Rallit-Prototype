import { useNavigate } from "react-router";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";

// HOME-03 매치 열기(코트 등록) 화면 자리입니다. 화면은 T3 작업에서 채웁니다.
export default function MatchCreatePage() {
  const navigate = useNavigate();

  return (
    <PageLayout
      header={
        <Header
          variant="subpage"
          title="매치 열기(코트 등록)"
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
