type PlayerFactsProps = {
  career: string;
  ntrp: string;
};

// 플레이어 카드 아래쪽의 구력·NTRP 두 줄입니다.
export function PlayerFacts({ career, ntrp }: PlayerFactsProps) {
  return (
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
  );
}
