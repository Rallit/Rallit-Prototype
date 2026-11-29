import { ActionButton } from "@/design-system/ActionButton";
import { Badge } from "@/design-system/Badge";
import { Profile } from "@/design-system/Profile";

type PlayerCardProps = {
  nickname: string;
  /** 오른쪽 위 배지. 예: "9위", "같은 지역" */
  badge?: string;
  career: string;
  ntrp: string;
  onOpen: () => void;
  onPropose?: () => void;
  /** 제안을 받지 않는 플레이어면 [경기 제안]을 끕니다. */
  proposeDisabled?: boolean;
  className?: string;
};

// 2열로 놓는 플레이어 카드입니다. 카드를 누르면 프로필, [경기 제안]을 누르면 제안으로 갑니다.
// 디자인 시스템의 ProfileCard와 모양이 같고, 버튼이 [경기 제안] 하나입니다.
export function PlayerCard({
  nickname,
  badge,
  career,
  ntrp,
  onOpen,
  onPropose,
  proposeDisabled = false,
  className,
}: PlayerCardProps) {
  return (
    <article
      className={[
        "box-border flex min-w-0 flex-col justify-between gap-medium rounded-lg border border-solid border-stroke-neutral-default bg-neutral-default p-inset-large",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${nickname} 프로필 보기`}
        className="flex cursor-pointer appearance-none flex-col gap-large border-0 bg-transparent p-0 text-start"
      >
        <span className="flex flex-col gap-small">
          <span className="flex items-start justify-between">
            <Profile size="S" />
            {badge && <Badge variant="blue">{badge}</Badge>}
          </span>
          <span className="typography-label-r-medium line-clamp-1 break-keep text-fg-neutral-default">
            {nickname}
          </span>
        </span>
        <dl className="m-0 grid w-full">
          <div className="flex items-center justify-between">
            <dt className="typography-caption-r-medium text-fg-neutral-tertiary">
              구력
            </dt>
            <dd className="typography-label-r-medium m-0 text-fg-neutral-secondary">
              {career}
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="typography-caption-r-medium text-fg-neutral-tertiary">
              NTRP
            </dt>
            <dd className="typography-label-r-medium m-0 text-fg-neutral-secondary">
              {ntrp}
            </dd>
          </div>
        </dl>
      </button>
      {onPropose && (
        <ActionButton
          size="S"
          fullWidth
          disabled={proposeDisabled}
          onClick={onPropose}
          aria-label={`${nickname}에게 경기 제안`}
        >
          경기 제안
        </ActionButton>
      )}
    </article>
  );
}
