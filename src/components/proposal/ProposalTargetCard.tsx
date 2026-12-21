import { Link } from "react-router";
import forwardIcon from "../../../assets/icons/forward-subtle.svg";
import { Badge } from "@/design-system/Badge";
import { Divider } from "@/design-system/Divider";
import { Profile } from "@/design-system/Profile";

type ProposalTargetCardProps = {
  nickname: string;
  /** "3년, NTRP 2.0" */
  careerNtrp: string;
  /** "여성, 20대". 없으면 숨깁니다. */
  genderAge: string | null;
  /** 경기 제안 받기를 켠 플레이어면 "초대 환영" 배지를 붙입니다. */
  welcomesInvites: boolean;
  profilePath: string;
};

// 매치 제안 화면 위쪽의 상대 요약(Figma 3268:34153)입니다. 오른쪽 > 를 누르면 상대 프로필로 갑니다.
export function ProposalTargetCard({
  nickname,
  careerNtrp,
  genderAge,
  welcomesInvites,
  profilePath,
}: ProposalTargetCardProps) {
  return (
    <section
      aria-label="제안 받을 플레이어"
      className="box-border flex items-center justify-between gap-small rounded-lg bg-neutral-default p-inset-large"
    >
      <div className="flex min-w-0 items-center gap-medium">
        <Profile size="S" />
        <div className="flex min-w-0 flex-col gap-micro">
          <div className="flex min-w-0 items-center gap-small">
            <strong className="typography-heading-bold truncate text-fg-neutral-default">
              {nickname}
            </strong>
            {welcomesInvites && <Badge variant="brand">초대 환영</Badge>}
          </div>
          <p className="typography-label-r-medium m-0 flex items-center gap-small whitespace-nowrap text-fg-neutral-secondary">
            <span>{careerNtrp}</span>
            {genderAge && (
              <>
                <Divider orientation="vertical" length={16} />
                <span>{genderAge}</span>
              </>
            )}
          </p>
        </div>
      </div>
      {/* 제안 화면을 기록에 남기지 않습니다. 프로필에서 다시 제안하면 앞의 제안 화면으로 돌아와 같은 제안을 또 보내게 되기 때문입니다. */}
      <Link
        to={profilePath}
        replace
        aria-label={`${nickname} 프로필 보기`}
        className="-mr-unit-8 grid size-9 shrink-0 place-items-center"
      >
        <img src={forwardIcon} alt="" className="block" />
      </Link>
    </section>
  );
}
