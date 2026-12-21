import forwardIcon from "../../../assets/icons/forward-24.svg";
import playerIcon from "../../../assets/icons/player-outline.svg";

type FollowBannerProps = {
  onClick: () => void;
};

// 관심 플레이어가 없을 때의 배너(PLY-05-01 빈 화면 4182:41265).
export function FollowBanner({ onClick }: FollowBannerProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="box-border flex w-full cursor-pointer appearance-none items-center gap-medium rounded-lg border-0 bg-neutral-default p-inset-large text-start"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-neutral-weak">
        <img src={playerIcon} alt="" className="block" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-micro">
        <span className="typography-body-bold text-fg-neutral-strong">
          관심 플레이어 추가하기
        </span>
        <span className="typography-label-r-regular text-fg-neutral-secondary">
          상대의 성장을 한 눈에 확인할 수 있어요
        </span>
      </span>
      <img src={forwardIcon} alt="" className="block shrink-0" />
    </button>
  );
}
