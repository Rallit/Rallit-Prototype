import { NavLink } from "react-router";
import {
  PLAYER_RANKING_PATH,
  PLAYER_SOCIAL_PATH,
} from "@/features/player/paths";

const segments = [
  { label: "소셜", to: PLAYER_SOCIAL_PATH },
  { label: "랭킹", to: PLAYER_RANKING_PATH },
];

// 플레이어 탭 상단의 [소셜 | 랭킹] 전환입니다.
// 배경 회색은 맞는 토큰이 없어 가장 가까운 bg-state-hover를 씁니다.
export function PlayerTabSwitch() {
  return (
    <nav
      aria-label="플레이어 탭"
      className="grid grid-cols-2 gap-micro rounded-md bg-state-hover p-inset-micro"
    >
      {segments.map((segment) => (
        <NavLink
          key={segment.to}
          to={segment.to}
          end
          className={({ isActive }) =>
            `typography-label-r-bold flex h-9 items-center justify-center rounded-sm no-underline ${isActive ? "bg-neutral-default text-fg-neutral-default" : "text-fg-neutral-tertiary"}`
          }
        >
          {segment.label}
        </NavLink>
      ))}
    </nav>
  );
}
