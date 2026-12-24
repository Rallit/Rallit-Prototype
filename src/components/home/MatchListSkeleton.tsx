type MatchListSkeletonProps = {
  /** 스크린 리더용 문구 */
  label?: string;
};

/** 카드가 위에서부터 0.3초씩 늦게 흐려졌다 돌아옵니다. */
const DELAYS = ["0s", "0.3s", "0.6s"];

const block = "block bg-neutral-weak";

// 매치 목록을 불러오는 동안 보이는 스켈레톤 카드 3장(Figma 4442:39632, 카드 4442:39656)입니다.
// 크기와 간격은 MatchCard와 같습니다. 움직임 줄이기를 켠 기기에서는 깜빡이지 않습니다.
export function MatchListSkeleton({
  label = "매치를 불러오는 중이에요",
}: MatchListSkeletonProps) {
  return (
    <div role="status" className="flex flex-col gap-small">
      <span className="sr-only">{label}</span>
      {DELAYS.map((delay) => (
        <div
          key={delay}
          aria-hidden="true"
          style={{ animationDelay: delay }}
          className="box-border flex h-32 w-full animate-card-loading items-center gap-medium rounded-lg bg-neutral-default p-inset-small motion-reduce:animate-none"
        >
          <span className={`${block} size-28 shrink-0 rounded-sm`} />
          <span className="flex min-w-0 flex-1 flex-col justify-between self-stretch py-inset-micro">
            <span className="flex flex-col gap-medium">
              <span className="flex gap-micro">
                <span className={`${block} h-6 w-[68px] rounded-sm`} />
                <span className={`${block} h-6 w-12 rounded-sm`} />
              </span>
              <span className="flex flex-col gap-micro">
                <span
                  className={`${block} h-5 w-[110px] max-w-full rounded-md`}
                />
                <span
                  className={`${block} h-4 w-[154px] max-w-full rounded-sm`}
                />
              </span>
            </span>
            <span className={`${block} h-4 w-[156px] max-w-full rounded-sm`} />
          </span>
        </div>
      ))}
    </div>
  );
}
