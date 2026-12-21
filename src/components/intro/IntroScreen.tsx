import type { ReactNode } from "react";
import { PageLayout } from "@/design-system/PageLayout";

type IntroScreenProps = {
  title: string;
  footer?: ReactNode;
};

// 서비스 소개(ONB-01-02)와 온보딩 완료(ONB-04-07)가 함께 쓰는 틀입니다.
// 가운데 그래픽은 Figma에서도 정해지지 않은 자리(graphic area)라 빈 자리로 둡니다.
export function IntroScreen({ title, footer }: IntroScreenProps) {
  return (
    <PageLayout
      footer={
        footer && (
          <div className="pb-[max(0px,calc(34px-env(safe-area-inset-bottom,0px)))]">
            {footer}
          </div>
        )
      }
    >
      <h1 className="typography-title-bold m-0 pt-20 whitespace-pre-line text-fg-neutral-strong">
        {title}
      </h1>
      <div
        aria-hidden="true"
        className="mx-auto mt-18 aspect-square w-full max-w-[320px] bg-neutral-weak"
      />
    </PageLayout>
  );
}
