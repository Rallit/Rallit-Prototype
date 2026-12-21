import type { PropsWithChildren, ReactNode } from "react";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { BottomTabBar } from "./BottomTabBar";

type TabLayoutProps = PropsWithChildren<
  | { title: string; onSettings?: () => void; header?: never }
  | { header: ReactNode; title?: never; onSettings?: never }
>;

// 하단 탭이 있는 화면(홈, 플레이어, 매치 현황, 마이)의 틀입니다.
// 제목만 넘기면 큰 제목 헤더를, header를 넘기면 그 헤더(로고 헤더, LNB 등)를 씁니다.
export function TabLayout({
  title,
  onSettings,
  header,
  children,
}: TabLayoutProps) {
  return (
    <PageLayout
      background="weak"
      header={
        header ?? (
          <Header variant="main" title={title ?? ""} onSettings={onSettings} />
        )
      }
      footer={<BottomTabBar />}
    >
      {children}
    </PageLayout>
  );
}
