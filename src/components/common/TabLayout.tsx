import type { PropsWithChildren } from "react";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { BottomTabBar } from "./BottomTabBar";

type TabLayoutProps = PropsWithChildren<{ title: string }>;

// 하단 탭이 있는 화면(홈, 플레이어, 매치 현황, 마이)의 틀입니다.
export function TabLayout({ title, children }: TabLayoutProps) {
  return (
    <PageLayout
      background="weak"
      header={<Header variant="main" title={title} />}
      footer={<BottomTabBar />}
    >
      {children}
    </PageLayout>
  );
}
