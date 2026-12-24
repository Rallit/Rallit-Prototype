import type { ReactNode } from "react";
import dashedLine from "../../../assets/images/dashed-line.svg";
import { PreferenceLines } from "./PreferenceLines";
import { ProfileIdentity } from "./ProfileIdentity";

type ProfileSummaryCardProps = {
  nickname: string;
  rankBadge: string | null;
  careerLabel: string;
  genderAgeLabel: string | null;
  imageSrc?: string | null;
  /** 최근 매치와 선호 조건 줄. 아직 불러오는 중이면 null이고 줄을 숨깁니다. */
  preferences: {
    lastMatchLabel: string;
    timeSentence: string;
    districtSentence: string;
    formatSentence: string;
  } | null;
  /** 이름 오른쪽 끝(공개 프로필의 하트) */
  trailing?: ReactNode;
  /** 카드 아래 버튼. 마이 메인은 [프로필 수정하기], 공개 프로필은 [매치 제안하기] */
  action?: ReactNode;
};

// 프로필 카드: 사진·닉네임·구력, 점선, 선호 조건 줄, 아래 버튼.
// 마이 메인(MY-01-01)과 공개 프로필(MY-01-08)이 함께 씁니다.
export function ProfileSummaryCard({
  nickname,
  rankBadge,
  careerLabel,
  genderAgeLabel,
  imageSrc,
  preferences,
  trailing,
  action,
}: ProfileSummaryCardProps) {
  return (
    <section
      aria-label="프로필"
      className="flex flex-col gap-medium rounded-lg bg-neutral-default p-inset-large"
    >
      <div className="flex items-center justify-between gap-small">
        <ProfileIdentity
          nickname={nickname}
          rankBadge={rankBadge}
          careerLabel={careerLabel}
          genderAgeLabel={genderAgeLabel}
          imageSrc={imageSrc}
        />
        {trailing}
      </div>
      <div className="flex h-3 items-center justify-center overflow-hidden">
        <img src={dashedLine} alt="" className="block shrink-0" />
      </div>
      <div className="flex flex-col gap-unit-16">
        {preferences && <PreferenceLines {...preferences} />}
        {action}
      </div>
    </section>
  );
}
