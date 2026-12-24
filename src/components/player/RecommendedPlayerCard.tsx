import { Link } from "react-router";
import { Badge } from "@/design-system/Badge";
import { Profile } from "@/design-system/Profile";
import { PlayerFacts } from "./PlayerFacts";

type RecommendedPlayerCardProps = {
  nickname: string;
  /** 오른쪽 위 배지. 예: "서초구", "주말 오전 선호", "호스트" */
  badge?: string;
  /** 추천 플레이어는 회색, 참가자 정보는 파랑 */
  badgeVariant?: "neutral" | "blue";
  career: string;
  ntrp: string;
  to: string;
  className?: string;
};

// 플레이어 찾기(PLY-02-01) '추천 플레이어' 2열 카드입니다. 누르면 그 플레이어의 프로필로 갑니다.
// 받은 제안 상세(PLY-03-03)의 '참가자 정보' 가로 카드도 이 카드를 씁니다.
export function RecommendedPlayerCard({
  nickname,
  badge,
  badgeVariant = "neutral",
  career,
  ntrp,
  to,
  className,
}: RecommendedPlayerCardProps) {
  return (
    <Link
      to={to}
      aria-label={`${nickname} 프로필 보기`}
      className={`box-border flex min-h-[174px] min-w-0 flex-col justify-between rounded-md border border-solid border-stroke-neutral-weak bg-neutral-default p-inset-large no-underline ${className ?? ""}`}
    >
      <span className="flex flex-col gap-small">
        {/* 폭 320처럼 좁아서 배지가 안 들어가면 프로필 아래 줄로 내려갑니다. */}
        <span className="flex flex-wrap items-start justify-between gap-micro">
          <Profile size="S" />
          {badge && <Badge variant={badgeVariant}>{badge}</Badge>}
        </span>
        <span className="typography-label-r-medium line-clamp-2 max-h-10 break-all text-fg-neutral-default">
          {nickname}
        </span>
      </span>
      <PlayerFacts career={career} ntrp={ntrp} />
    </Link>
  );
}
