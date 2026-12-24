import heartIcon from "../../../assets/icons/heart.svg";
import heartFilledIcon from "../../../assets/icons/heart-filled.svg";
import { IconButton } from "@/design-system/IconButton";

type LikeButtonProps = {
  liked: boolean;
  /** 화면 읽기 프로그램이 읽을 이름 */
  nickname: string;
  disabled?: boolean;
  onToggle: () => void;
};

// 공개 프로필(MY-01-08)의 하트: 관심 플레이어로 등록하거나 뺍니다. 랭킹 화면의 별 버튼과 같은 데이터입니다.
// Figma에는 빈 하트만 있어, 등록한 상태는 같은 윤곽을 채우고 랭킹의 채운 별과 같은 파란색으로 그립니다.
export function LikeButton({
  liked,
  nickname,
  disabled,
  onToggle,
}: LikeButtonProps) {
  return (
    <IconButton
      icon={liked ? heartFilledIcon : heartIcon}
      iconColor={liked ? "var(--fg-accent-default)" : undefined}
      aria-label={`${nickname} 관심 플레이어`}
      aria-pressed={liked}
      disabled={disabled}
      onClick={onToggle}
      className="-my-2.5 -mr-2.5"
    />
  );
}
