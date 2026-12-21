import type { ReactNode } from "react";
import { PreferenceLines } from "./PreferenceLines";
import { ProfileIdentity } from "./ProfileIdentity";

type ProfileSummaryCardProps = {
  nickname: string;
  rankBadge: string | null;
  careerLabel: string;
  genderAgeLabel: string | null;
  imageSrc?: string | null;
  lastMatchLabel: string;
  timeSentence: string;
  districtSentence: string;
  formatSentence: string;
  /** 카드 아래 버튼. 내 프로필은 [프로필 수정], 공개 프로필은 [매치 제안하기] */
  action?: ReactNode;
};

// 프로필 화면 첫 카드: 사진·닉네임·구력, 선호 조건 줄, 아래 버튼.
// 내 프로필(MY-01-02)과 공개 프로필(MY-01-06)이 함께 씁니다.
export function ProfileSummaryCard({
  nickname,
  rankBadge,
  careerLabel,
  genderAgeLabel,
  imageSrc,
  lastMatchLabel,
  timeSentence,
  districtSentence,
  formatSentence,
  action,
}: ProfileSummaryCardProps) {
  return (
    <section
      aria-label="프로필"
      className="flex flex-col gap-large rounded-lg bg-neutral-default p-inset-large"
    >
      <ProfileIdentity
        nickname={nickname}
        rankBadge={rankBadge}
        careerLabel={careerLabel}
        genderAgeLabel={genderAgeLabel}
        imageSrc={imageSrc}
      />
      <PreferenceLines
        lastMatchLabel={lastMatchLabel}
        timeSentence={timeSentence}
        districtSentence={districtSentence}
        formatSentence={formatSentence}
      />
      {action}
    </section>
  );
}
