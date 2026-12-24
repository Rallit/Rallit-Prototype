import { Link } from "react-router";
import trophyImage from "../../../assets/images/result-trophy.svg";

type ResultBannerProps = {
  /** 종료 매치 목록 */
  to: string;
};

// 홈 위쪽의 결과 입력 배너(Figma 4634:40916)입니다. 결과를 기록할 수 있는 끝난 경기가 있을 때만 보입니다.
// 라임 그라데이션의 끝 색(lime/50)은 의미 토큰이 없어 원본 색 변수를 씁니다.
export function ResultBanner({ to }: ResultBannerProps) {
  return (
    <Link
      to={to}
      className="relative box-border flex w-full flex-col gap-micro overflow-hidden rounded-lg bg-linear-to-b from-primary-default to-(--lime-50) px-inset-large py-inset-large-plus no-underline"
    >
      <img
        src={trophyImage}
        alt=""
        className="absolute top-1.5 right-2.5 block"
      />
      <span className="typography-headline-bold relative text-fg-neutral-strong">
        매치를 마치셨나요?
      </span>
      <span className="typography-label-r-regular relative text-fg-neutral-secondary">
        결과를 입력하고 포인트를 확인하세요
      </span>
    </Link>
  );
}
