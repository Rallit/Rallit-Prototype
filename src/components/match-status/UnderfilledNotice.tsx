type UnderfilledNoticeProps = {
  title: string;
  description: string;
};

// 신청 현황에서 참가 확정된 게스트에게 보여 주는 인원 미달 안내입니다.
// 1차 모집 마감(시작 24시간 전)이 지났는데 정원이 안 찼을 때만 나옵니다.
export function UnderfilledNotice({
  title,
  description,
}: UnderfilledNoticeProps) {
  return (
    <section
      aria-label="인원 미달 안내"
      className="flex flex-col gap-micro rounded-lg bg-neutral-weak p-inset-large"
    >
      <h3 className="typography-label-l-bold m-0 text-fg-neutral-default">
        {title}
      </h3>
      <p className="typography-label-r-regular m-0 break-keep text-fg-neutral-secondary">
        {description}
      </p>
    </section>
  );
}
