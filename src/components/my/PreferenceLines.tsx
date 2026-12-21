import clockIcon from "../../../assets/icons/clock-tertiary.svg";
import locationIcon from "../../../assets/icons/location.svg";
import tennisIcon from "../../../assets/icons/tennis-small.svg";

type PreferenceLinesProps = {
  /** "최근 매치: 8일 전" */
  lastMatchLabel: string;
  /** "평일 저녁이 편해요" */
  timeSentence: string;
  /** "마포구 · 서대문구에서 활동해요" */
  districtSentence: string;
  /** "복식 · 랠리 즐겨요" */
  formatSentence: string;
};

// 프로필 카드의 선호 조건 줄: 최근 매치, 선호 시간대, 활동 지역, 즐기는 경기 방식.
export function PreferenceLines({
  lastMatchLabel,
  timeSentence,
  districtSentence,
  formatSentence,
}: PreferenceLinesProps) {
  const lines = [
    { icon: clockIcon, text: timeSentence },
    { icon: locationIcon, text: districtSentence },
    { icon: tennisIcon, text: formatSentence },
  ];

  return (
    <div className="flex flex-col gap-micro">
      <p className="typography-label-r-regular m-0 text-fg-neutral-secondary">
        {lastMatchLabel}
      </p>
      {lines.map(({ icon, text }) => (
        <p
          key={icon}
          className="typography-label-r-regular m-0 flex min-w-0 items-center gap-micro text-fg-neutral-secondary"
        >
          <img src={icon} alt="" className="block size-4 shrink-0" />
          <span className="min-w-0 break-keep">{text}</span>
        </p>
      ))}
    </div>
  );
}
