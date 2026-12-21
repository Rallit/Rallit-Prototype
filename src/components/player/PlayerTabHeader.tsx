import { LnbTabs } from "@/components/common/LnbTabs";
import {
  PLAYER_RANKING_PATH,
  PLAYER_SOCIAL_PATH,
} from "@/features/player/paths";

const tabs = [
  { label: "소셜", to: PLAYER_SOCIAL_PATH, end: true },
  { label: "랭킹", to: PLAYER_RANKING_PATH, end: true },
];

// 플레이어 탭 상단의 [소셜] [랭킹] 큰 글자 탭(PLY-01-01, PLY-05-01)입니다.
export function PlayerTabHeader() {
  return <LnbTabs tabs={tabs} ariaLabel="플레이어 탭" />;
}
