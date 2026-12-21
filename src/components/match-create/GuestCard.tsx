import { Badge } from "@/design-system/Badge";
import { Profile } from "@/design-system/Profile";

// 매치 열기 완료 화면의 추천 게스트 카드(HOME-04-03)입니다.
// 디자인 시스템 ProfileCard와 비슷하지만 Figma는 두 칸 격자에 꽉 차는 너비, 옅은 테두리, 회색 배지를 씁니다.

type GuestCardProps = {
  name: string;
  badge: string | null;
  career: string;
  ntrp: string;
  onClick: () => void;
};

export function GuestCard({
  name,
  badge,
  career,
  ntrp,
  onClick,
}: GuestCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${name} 프로필 보기`}
      className="box-border flex h-[174px] w-full min-w-0 cursor-pointer appearance-none flex-col gap-small rounded-md border border-solid border-stroke-neutral-weak bg-neutral-default p-inset-large text-start active:bg-state-pressed"
    >
      <span className="flex w-full flex-col gap-small">
        <span className="flex w-full items-start justify-between gap-micro">
          <Profile size="S" />
          {badge && <Badge variant="neutral">{badge}</Badge>}
        </span>
        <span className="typography-label-r-medium line-clamp-2 max-h-10 w-full break-keep text-fg-neutral-default">
          {name}
        </span>
      </span>
      <span className="grid w-full">
        <span className="flex items-center justify-between">
          <span className="typography-caption-r-medium text-fg-neutral-tertiary">
            구력
          </span>
          <span className="typography-label-r-medium text-fg-neutral-secondary">
            {career}
          </span>
        </span>
        <span className="flex items-center justify-between">
          <span className="typography-caption-r-medium text-fg-neutral-tertiary">
            NTRP
          </span>
          <span className="typography-label-r-medium text-fg-neutral-secondary">
            {ntrp}
          </span>
        </span>
      </span>
    </button>
  );
}
