import linkOutIcon from "../../../assets/icons/link-out.svg";

type CourtGuideProps = {
  /** 카카오맵에서 코트를 여는 주소 */
  mapUrl: string;
};

// 코트 이용 안내입니다. 지도는 자리표시만 두고, [정보 확인하기]를 누르면 카카오맵을 새 창으로 엽니다.
export function CourtGuide({ mapUrl }: CourtGuideProps) {
  return (
    <section
      aria-labelledby="match-court-title"
      className="flex flex-col gap-small"
    >
      <h3
        id="match-court-title"
        className="typography-headline-bold m-0 text-fg-neutral-default"
      >
        코트 이용 안내
      </h3>
      <div className="box-border flex h-[136px] flex-col justify-end rounded-lg bg-neutral-weak p-inset-medium">
        <a
          href={mapUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="카카오맵에서 코트 정보 확인하기 (새 창)"
          className="typography-caption-r-medium inline-flex w-fit items-center gap-micro rounded-sm bg-layer-overlay px-inset-small py-inset-micro text-fg-neutral-inverse no-underline"
        >
          정보 확인하기
          <img src={linkOutIcon} alt="" className="block" />
        </a>
      </div>
    </section>
  );
}
