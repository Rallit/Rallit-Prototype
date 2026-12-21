import { Link } from "react-router";
import { Profile } from "@/design-system/Profile";

type FindPlayersBannerProps = {
  to: string;
};

// 소셜 화면(PLY-01-01)의 [플레이어 찾기] 배너입니다. 누르면 플레이어 찾기(PLY-02-01)로 갑니다.
// 오른쪽 아래 프로필 원 세 개는 장식입니다(사진은 받지 않아 빈 원으로 둡니다).
export function FindPlayersBanner({ to }: FindPlayersBannerProps) {
  return (
    <Link
      to={to}
      className="relative box-border block h-[195px] w-full overflow-hidden rounded-md bg-linear-to-b from-primary-default to-neutral-default p-inset-large no-underline"
    >
      <span className="flex w-[207px] max-w-full flex-col gap-micro">
        <strong className="typography-heading-bold text-fg-neutral-default">
          플레이어 찾기
        </strong>
        <span className="typography-label-r-regular break-keep text-fg-neutral-secondary">
          실력과 선호 조건을 바탕으로 추천해요
        </span>
      </span>
      <span aria-hidden="true">
        <Profile
          size="L"
          className="absolute! top-[75px] right-[52px] size-[78px]!"
        />
        <Profile size="M" className="absolute! top-[115px] right-[111px]" />
        <Profile size="S" className="absolute! top-[135px] right-unit-20" />
      </span>
    </Link>
  );
}
