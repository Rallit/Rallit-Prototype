import linkOutIcon from "../../../assets/icons/link-out.svg";
import locationIcon from "../../../assets/icons/location.svg";

type RouteMapCardProps = {
  courtName: string;
  courtAddress: string | null;
  /** 지도 앱에서 코트를 여는 주소 */
  mapUrl: string;
};

// 참가 확정(MCH-03-05)의 '가는 길'. 지도를 그리는 대신 코트 이름과 주소를 보여 주고,
// [정보 확인하기]를 누르면 새 창에서 지도를 엽니다.
export function RouteMapCard({
  courtName,
  courtAddress,
  mapUrl,
}: RouteMapCardProps) {
  return (
    <section className="flex flex-col gap-medium" aria-label="가는 길">
      <h3 className="typography-headline-bold m-0 text-fg-neutral-default">
        가는 길
      </h3>
      <div className="relative box-border flex h-[136px] flex-col justify-end overflow-hidden rounded-lg bg-neutral-weak p-inset-medium">
        <div className="absolute inset-x-0 top-0 bottom-10 flex flex-col items-center justify-center gap-micro px-inset-large text-center">
          <img src={locationIcon} alt="" className="block" />
          <p className="typography-label-r-medium m-0 max-w-full truncate text-fg-neutral-secondary">
            {courtName}
          </p>
          {courtAddress && (
            <p className="typography-caption-r-regular m-0 max-w-full truncate text-fg-neutral-tertiary">
              {courtAddress}
            </p>
          )}
        </div>
        <a
          href={mapUrl}
          target="_blank"
          rel="noreferrer"
          className="typography-caption-r-medium relative flex w-fit items-center gap-micro rounded-sm bg-layer-overlay px-inset-small py-inset-micro text-fg-neutral-inverse no-underline"
        >
          정보 확인하기
          <img src={linkOutIcon} alt="" className="block shrink-0" />
        </a>
      </div>
    </section>
  );
}
