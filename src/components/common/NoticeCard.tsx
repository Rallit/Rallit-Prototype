import type { ReactNode } from "react";

type NoticeCardProps = {
  title: string;
  description?: string;
  children?: ReactNode;
};

// 빈 목록이나 아직 만들지 않은 화면을 알리는 흰 카드입니다.
export function NoticeCard({ title, description, children }: NoticeCardProps) {
  return (
    <section className="flex flex-col items-center gap-micro rounded-lg bg-neutral-default px-inset-large py-inset-extra-large text-center">
      <h2 className="typography-label-l-bold m-0 text-fg-neutral-default">
        {title}
      </h2>
      {description && (
        <p className="typography-caption-r-regular m-0 break-keep text-fg-neutral-tertiary">
          {description}
        </p>
      )}
      {children}
    </section>
  );
}
