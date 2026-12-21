import { Link } from "react-router";
import { ActionButton } from "@/design-system/ActionButton";
import { Badge } from "@/design-system/Badge";
import { Profile } from "@/design-system/Profile";
import { PlayerFacts } from "./PlayerFacts";

type RecentPartnerCardProps = {
  nickname: string;
  /** 오른쪽 위 배지. 예: "9위" */
  badge?: string;
  career: string;
  ntrp: string;
  profilePath: string;
  onPropose: () => void;
  /** 제안을 받지 않는 플레이어면 [제안]을 끕니다. */
  proposeDisabled: boolean;
};

// 플레이어 찾기(PLY-02-01) '최근 함께한 사람' 카드입니다.
// 카드 위쪽을 누르면 프로필, [제안]을 누르면 매치 제안으로 갑니다.
export function RecentPartnerCard({
  nickname,
  badge,
  career,
  ntrp,
  profilePath,
  onPropose,
  proposeDisabled,
}: RecentPartnerCardProps) {
  return (
    <article className="box-border flex h-[218px] w-[152px] shrink-0 flex-col justify-between rounded-md border border-solid border-stroke-neutral-weak bg-neutral-default p-inset-large">
      <Link
        to={profilePath}
        aria-label={`${nickname} 프로필 보기`}
        className="flex flex-col gap-small no-underline"
      >
        <span className="flex items-start justify-between">
          <Profile size="S" />
          {badge && <Badge variant="blue">{badge}</Badge>}
        </span>
        <span className="typography-label-r-medium line-clamp-2 max-h-10 break-all text-fg-neutral-default">
          {nickname}
        </span>
      </Link>
      <div className="flex flex-col gap-small">
        <PlayerFacts career={career} ntrp={ntrp} />
        <ActionButton
          size="S"
          fullWidth
          disabled={proposeDisabled}
          onClick={onPropose}
          aria-label={`${nickname}에게 매치 제안`}
        >
          제안
        </ActionButton>
      </div>
    </article>
  );
}
