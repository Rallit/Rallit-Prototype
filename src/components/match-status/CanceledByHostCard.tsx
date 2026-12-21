import { Link } from "react-router";
import { Profile } from "@/design-system/Profile";

type CanceledByHostCardProps = {
  hostNickname: string;
  /** 호스트 프로필 경로 */
  hostPath: string;
  /** "인원 부족으로 인한 취소", 기타는 호스트가 쓴 내용 */
  reason: string;
};

// 호스트가 매치를 취소했을 때(MCH-04-05) 호스트와 취소 사유를 보여 주는 회색 카드입니다.
export function CanceledByHostCard({
  hostNickname,
  hostPath,
  reason,
}: CanceledByHostCardProps) {
  return (
    <section
      aria-label="취소 사유"
      className="flex flex-col gap-large rounded-lg bg-neutral-weak p-inset-large"
    >
      <Link
        to={hostPath}
        className="flex w-fit items-center gap-medium no-underline"
      >
        <Profile size="S" />
        <span className="flex flex-col">
          <span className="typography-label-r-bold text-fg-neutral-secondary">
            {hostNickname}
          </span>
          <span className="typography-caption-r-medium text-fg-neutral-tertiary underline [text-underline-position:from-font]">
            호스트
          </span>
        </span>
      </Link>
      <p className="typography-label-r-regular m-0 break-keep whitespace-pre-line text-fg-neutral-default">
        {reason}
      </p>
    </section>
  );
}
