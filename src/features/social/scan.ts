import type { Court } from "@/apis/matches.types";
import { upcomingSeoulDays } from "@/features/player/format";

// 경기 제안의 '예약 내역 스캔'입니다.
// 예약 화면 인식(OCR)은 아직 연동하지 않아서, 사진을 고르면 그럴듯한 분석 결과를 만들어 채웁니다.
// 고른 사진은 화면에서 미리 보기만 하고 어디에도 저장하거나 보내지 않습니다.

export type ScanResult = {
  /** 서울 날짜 "2026-12-26" */
  date: string;
  /** "10:00" */
  startTime: string;
  endTime: string;
  courtId: string;
};

/**
 * 가짜 분석 결과: 오늘부터 이틀 뒤 이후 첫 주말(없으면 이틀 뒤) 10~12시,
 * 내 활동 지역의 첫 코트(없으면 첫 코트)입니다.
 */
export function fakeScanResult(
  courts: Court[],
  myDistricts: string[],
  now = new Date(),
): ScanResult | null {
  const court =
    courts.find((item) => myDistricts.includes(item.district)) ?? courts[0];
  if (!court) return null;
  const days = upcomingSeoulDays(9, now).slice(2);
  const day =
    days.find((item) => item.weekday === "토" || item.weekday === "일") ??
    days[0];
  return {
    date: day.id,
    startTime: "10:00",
    endTime: "12:00",
    courtId: court.id,
  };
}
