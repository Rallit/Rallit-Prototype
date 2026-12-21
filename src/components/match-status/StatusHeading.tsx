import type { ReactNode } from "react";

type StatusHeadingProps = {
  /** 맨 위 배지. 예: <Badge>수락 대기</Badge> */
  badge: ReactNode;
  title: string;
  description: string;
};

// 신청 현황(MCH-03-01, 03-05, 04-05) 맨 위의 상태 배지, 제목, 안내 문구입니다.
export function StatusHeading({
  badge,
  title,
  description,
}: StatusHeadingProps) {
  return (
    <div className="flex flex-col gap-small">
      {badge}
      <div className="flex flex-col gap-micro">
        <h2 className="typography-heading-bold m-0 break-keep text-fg-neutral-default">
          {title}
        </h2>
        <p className="typography-body-medium m-0 break-keep text-fg-neutral-tertiary">
          {description}
        </p>
      </div>
    </div>
  );
}
