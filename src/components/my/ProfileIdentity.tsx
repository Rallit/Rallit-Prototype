import { Badge } from "@/design-system/Badge";
import { Divider } from "@/design-system/Divider";
import { Profile } from "@/design-system/Profile";

type ProfileIdentityProps = {
  nickname: string;
  /** 지난달 순위 배지. 예: "10월 3위". 없으면 숨깁니다. */
  rankBadge?: string | null;
  /** "3년, NTRP 2.0" */
  careerLabel: string;
  /** "여성, 20대". 없으면 구분선과 함께 숨깁니다. */
  genderAgeLabel: string | null;
  imageSrc?: string | null;
};

// 프로필 카드 윗줄: 사진(60), 닉네임과 지난달 순위 배지, 구력·NTRP | 성별·연령대.
// 마이 메인(MY-01-01), 내 프로필(MY-01-02), 공개 프로필(MY-01-06)이 함께 씁니다.
export function ProfileIdentity({
  nickname,
  rankBadge,
  careerLabel,
  genderAgeLabel,
  imageSrc,
}: ProfileIdentityProps) {
  return (
    <div className="flex min-w-0 items-center gap-medium">
      <Profile size="M" src={imageSrc} alt="" />
      <div className="flex min-w-0 flex-col gap-micro">
        <div className="flex min-w-0 items-center gap-small">
          <span className="typography-heading-bold truncate text-fg-neutral-default">
            {nickname}
          </span>
          {rankBadge && <Badge>{rankBadge}</Badge>}
        </div>
        <div className="flex min-w-0 items-center gap-small">
          <span className="typography-label-r-medium truncate text-fg-neutral-secondary">
            {careerLabel}
          </span>
          {genderAgeLabel && (
            <>
              <Divider orientation="vertical" length={16} />
              <span className="typography-label-r-medium truncate text-fg-neutral-secondary">
                {genderAgeLabel}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
