import { ActionButton } from "@/design-system/ActionButton";
import { Badge } from "@/design-system/Badge";
import { Profile } from "@/design-system/Profile";

type RankingPlayerCardProps = {
  nickname: string;
  /** 이번 주(없으면 이번 달) 순위. 순위가 없으면 배지를 숨깁니다. */
  rank: number | null;
  career: string;
  ntrp: string;
  onOpen: () => void;
  onPropose: () => void;
};

// 랭킹 매치 제안을 받는 플레이어 카드(PLY-05-03 3156:22920). 카드를 누르면 프로필, [경기 제안]은 제안 시트.
export function RankingPlayerCard({
  nickname,
  rank,
  career,
  ntrp,
  onOpen,
  onPropose,
}: RankingPlayerCardProps) {
  return (
    <article className="box-border flex h-[218px] min-w-0 flex-1 flex-col justify-between rounded-md border border-solid border-stroke-neutral-weak bg-neutral-default p-inset-large">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${nickname} 프로필 보기`}
        className="flex cursor-pointer appearance-none flex-col gap-small border-0 bg-transparent p-0 text-start"
      >
        <span className="flex w-full items-start justify-between">
          <Profile size="S" />
          {rank !== null && <Badge variant="blue">{rank}위</Badge>}
        </span>
        <span className="typography-label-r-medium line-clamp-2 w-full break-keep text-fg-neutral-default">
          {nickname}
        </span>
      </button>
      <div className="flex flex-col gap-small">
        <dl className="m-0 flex flex-col">
          <div className="flex items-center justify-between">
            <dt className="typography-caption-r-medium text-fg-neutral-tertiary">
              구력
            </dt>
            <dd className="typography-label-r-medium m-0 text-right text-fg-neutral-secondary">
              {career}
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="typography-caption-r-medium text-fg-neutral-tertiary">
              NTRP
            </dt>
            <dd className="typography-label-r-medium m-0 text-right text-fg-neutral-secondary">
              {ntrp}
            </dd>
          </div>
        </dl>
        <ActionButton
          size="S"
          onClick={onPropose}
          aria-label={`${nickname}에게 경기 제안`}
          className="w-[118px]! max-w-full"
        >
          경기 제안
        </ActionButton>
      </div>
    </article>
  );
}
