import type { FinishedMatch } from "@/apis/home.types";

// 종료 매치(MCH-05-00) 목록의 남은 시간입니다. 기록은 경기가 끝나고 72시간 뒤에 자동으로 확정됩니다.

const MINUTE = 60_000;

/** 아직 기록할 수 있는 매치만, 남은 시간이 짧은 순으로 */
export function openFinishedMatches(matches: FinishedMatch[], now: number) {
  return matches
    .filter((match) => new Date(match.closesAt).getTime() > now)
    .sort((a, b) => a.closesAt.localeCompare(b.closesAt));
}

/** 기록이 확정될 때까지 남은 시간. 결과 기록 화면의 확정 안내처럼 남은 초는 버립니다. 1시간 미만이면 "3분 남음"(급함), 그 이상은 "52시간 32분" */
export function remainingLabel(closesAt: string, now: number) {
  const minutes = Math.max(
    1,
    Math.floor((new Date(closesAt).getTime() - now) / MINUTE),
  );
  if (minutes < 60) return { label: `${minutes}분 남음`, urgent: true };
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return {
    label: rest === 0 ? `${hours}시간` : `${hours}시간 ${rest}분`,
    urgent: false,
  };
}
