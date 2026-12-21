import starIcon from "../../../assets/icons/star.svg";
import starFillIcon from "../../../assets/icons/star-fill.svg";
import { IconButton } from "@/design-system/IconButton";

type FollowToggleButtonProps = {
  following: boolean;
  /** 화면 읽기 프로그램이 읽을 이름 */
  nickname: string;
  disabled?: boolean;
  onToggle: () => void;
  className?: string;
};

// 관심 플레이어 추가·해제 별 버튼. 고른 사람은 채운 파란 별, 아니면 빈 회색 별입니다.
// Figma에 정식 아이콘 버튼이 없어 디자인 시스템 IconStar(3052:19827, 3052:19829)를 씁니다.
export function FollowToggleButton({
  following,
  nickname,
  disabled,
  onToggle,
  className,
}: FollowToggleButtonProps) {
  return (
    <IconButton
      icon={following ? starFillIcon : starIcon}
      iconColor={
        following ? "var(--fg-accent-default)" : "var(--fg-neutral-tertiary)"
      }
      aria-label={`${nickname} 관심 플레이어`}
      aria-pressed={following}
      disabled={disabled}
      onClick={onToggle}
      className={className}
    />
  );
}
