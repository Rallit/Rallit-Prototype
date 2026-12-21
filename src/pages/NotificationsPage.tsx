import { useNavigate } from "react-router";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";

// HOME-05-01 알림 화면 자리입니다. 화면은 T2 작업에서 채웁니다.
export default function NotificationsPage() {
  const navigate = useNavigate();

  return (
    <PageLayout
      header={
        <Header
          variant="subpage"
          title="알림"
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
