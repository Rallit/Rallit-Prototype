import type { ReservationScanFailure } from "@/apis/matchCreate.types";

// 예약 캡처 인식은 실제로 하지 않고 결과만 흉내 냅니다. 사진은 어디에도 올리거나 저장하지 않습니다.
// 결과는 파일 이름에 든 낱말로 정해서, 실패 화면을 언제든 다시 볼 수 있게 합니다.
//
// | 파일 이름에 든 낱말          | 결과                         |
// | ---------------------------- | ---------------------------- |
// | 취소, cancel                 | 취소된 예약                  |
// | 여러, multi                  | 예약이 여러 건 보임          |
// | 아님, not (또는 사진이 아님) | 예약 화면 아님               |
// | 실패, fail, blur             | 읽지 못함                    |
// | 일부, partial                | 인식 성공, 시작 시각만 비움  |
// | 그 밖                        | 인식 성공                    |

/** 실패 사유별 안내 문구(Figma 4150:39063) */
export const SCAN_FAILURE_CAPTIONS: Record<ReservationScanFailure, string> = {
  NOT_RESERVATION:
    "예약 내역을 찾지 못했어요. 예약 완료 화면을 캡처해 올려 주세요.",
  CANCELED: "취소된 예약이에요. 예약 상태를 확인해 주세요.",
  MULTIPLE:
    "예약이 여러 건 보여요. 매치를 열 예약 한 건만 나오게 캡처해 주세요.",
  UNREADABLE: "사진을 인식하지 못했어요. 아래에서 입력해 주세요.",
};

export type FakeScanOutcome = ReservationScanFailure | "RECOGNIZED" | "PARTIAL";

const keywordRules: { outcome: FakeScanOutcome; words: string[] }[] = [
  { outcome: "CANCELED", words: ["취소", "cancel"] },
  { outcome: "MULTIPLE", words: ["여러", "multi"] },
  { outcome: "NOT_RESERVATION", words: ["아님", "not"] },
  { outcome: "UNREADABLE", words: ["실패", "fail", "blur"] },
  { outcome: "PARTIAL", words: ["일부", "partial"] },
];

/** 파일 이름을 낱말로 나눕니다. "my-cancel_shot.png" -> ["my", "cancel", "shot", "png"] */
function fileNameWords(fileName: string) {
  return fileName
    .toLowerCase()
    .split(/[^a-z0-9가-힣]+/)
    .filter(Boolean);
}

/** 파일 이름과 종류로 흉내 낼 인식 결과를 정합니다. */
export function fakeScanOutcome(
  fileName: string,
  mimeType: string,
): FakeScanOutcome {
  if (mimeType && !mimeType.startsWith("image/")) return "NOT_RESERVATION";
  const words = fileNameWords(fileName);
  const matched = keywordRules.find(({ words: keywords }) =>
    keywords.some((keyword) =>
      /[가-힣]/.test(keyword)
        ? words.some((word) => word.includes(keyword))
        : words.includes(keyword),
    ),
  );
  return matched?.outcome ?? "RECOGNIZED";
}

/** 같은 파일 이름이면 같은 코트·코트 번호를 고르도록 쓰는 간단한 해시 */
export function hashText(text: string) {
  let hash = 0;
  for (const char of text) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  }
  return hash;
}
