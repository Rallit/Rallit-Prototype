import { useNavigate } from "react-router";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";

// MY-01-02 내 프로필 화면 자리입니다. 화면은 T8 작업에서 채웁니다.
export default function MyProfilePage() {
  const navigate = useNavigate();

  return (
    <PageLayout
      header={
        <Header
          variant="subpage"
          title="내 프로필"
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
