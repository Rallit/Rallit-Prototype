import { NavLink } from "react-router";
import homeIcon from "../../../assets/icons/home.svg";
import homeActiveIcon from "../../../assets/icons/home-active.svg";
import myIcon from "../../../assets/icons/my.svg";
import myActiveIcon from "../../../assets/icons/my-active.svg";
import playersIcon from "../../../assets/icons/players.svg";
import playersActiveIcon from "../../../assets/icons/players-active.svg";
import tennisIcon from "../../../assets/icons/tennis.svg";
import tennisActiveIcon from "../../../assets/icons/tennis-active.svg";
import {
  HOME_TAB_PATH,
  MATCH_STATUS_PATH,
  MY_PATH,
  PLAYER_SOCIAL_PATH,
} from "@/features/player/paths";

const tabs = [
  {
    label: "홈",
    to: HOME_TAB_PATH,
    icon: homeIcon,
    activeIcon: homeActiveIcon,
  },
  {
    label: "플레이어",
    to: PLAYER_SOCIAL_PATH,
    icon: playersIcon,
    activeIcon: playersActiveIcon,
  },
  {
    label: "매치 현황",
    to: MATCH_STATUS_PATH,
    icon: tennisIcon,
    activeIcon: tennisActiveIcon,
  },
  { label: "마이", to: MY_PATH, icon: myIcon, activeIcon: myActiveIcon },
];

// 하단 탭 4개(홈 / 플레이어 / 매치 현황 / 마이)입니다.
// 디자인 시스템의 BottomNavItem과 모양이 같고, 플레이어 탭은 /players 아래 경로(랭킹 등)에서도 켜집니다.
export function BottomTabBar() {
  return (
    <nav
      aria-label="하단 탭"
      className="flex items-start justify-between border-x-0 border-t border-b-0 border-solid border-stroke-neutral-weak px-unit-24"
    >
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          className={({ isActive }) =>
            `typography-caption-r-medium flex w-16 shrink-0 flex-col items-center justify-center gap-micro py-inset-medium text-center no-underline ${isActive ? "text-fg-neutral-default" : "text-fg-neutral-subtle"}`
          }
        >
          {({ isActive }) => (
            <>
              <span className="grid size-6 place-items-center">
                <img
                  src={isActive ? tab.activeIcon : tab.icon}
                  alt=""
                  className="block"
                />
              </span>
              {tab.label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
