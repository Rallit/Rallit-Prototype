import { usePlayerFollow } from "@/hooks/usePlayerFollow";
import { FollowToggleButton } from "./FollowToggleButton";

type FollowButtonProps = {
  userId: string;
  nickname: string;
  /** 저장하지 못했을 때 문구를 받습니다(토스트 등). */
  onError?: (message: string) => void;
  className?: string;
};

// 한 플레이어를 관심 플레이어로 추가·해제하는 별 버튼. 직접 읽고 저장합니다.
// 공개 프로필(/players/:userId) 헤더 오른쪽 같은 곳에 둘 수 있습니다.
export function FollowButton({
  userId,
  nickname,
  onError,
  className,
}: FollowButtonProps) {
  const { following, loading, pending, toggle } = usePlayerFollow(
    userId,
    onError,
  );

  return (
    <FollowToggleButton
      following={following}
      nickname={nickname}
      disabled={loading || pending}
      onToggle={() => void toggle()}
      className={className}
    />
  );
}
