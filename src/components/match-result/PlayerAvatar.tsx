type PlayerAvatarProps = {
  nickname: string;
  /** S 20px (게임 목록, 플레이어 고르기), L 40px (게임 입력 시트) */
  size: "S" | "L";
  /** 이긴 쪽이거나 고른 플레이어면 강조 테두리 */
  highlighted?: boolean;
  className?: string;
};

// 플레이어 프로필 원입니다. 프로필 사진을 저장하지 않으므로 사진 대신 빈 원을 그리고,
// 40px 원에는 닉네임 첫 글자를 넣어 누구인지 알아보게 합니다.
export function PlayerAvatar({
  nickname,
  size,
  highlighted = false,
  className,
}: PlayerAvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={[
        "box-border inline-grid shrink-0 place-items-center overflow-hidden rounded-pill bg-neutral-default",
        size === "S"
          ? "size-5 border-[0.5px] border-solid"
          : "typography-label-r-medium size-10 border border-solid text-fg-neutral-tertiary",
        highlighted
          ? "border-stroke-brand-focus"
          : "border-stroke-neutral-default",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {size === "L" && Array.from(nickname)[0]}
    </span>
  );
}
