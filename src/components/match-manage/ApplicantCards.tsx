import { Link } from "react-router";
import type { MatchApplicant } from "@/apis/matchManage.types";
import { ProfileCard } from "@/design-system/ProfileCard";
import { applicantDetails, genderLabels } from "@/features/match-manage/format";
import { playerProfilePath } from "@/features/player/paths";

type ApplicantCardsProps = {
  applicants: MatchApplicant[];
  /** 답하는 중인 신청자. 그동안 모든 카드의 버튼을 막습니다. */
  busyUserId: string | null;
  onAccept: (applicant: MatchApplicant) => void;
  onReject: (applicant: MatchApplicant) => void;
};

// 내가 연 매치(MCH-02-01)의 '새 신청 N': 수락 대기 신청자를 가로로 넘겨 보는 카드와 [거절] [수락].
// 카드 위쪽(사진과 이름)을 누르면 그 사람의 프로필로 갑니다. 신청이 없으면 빈 안내를 보여 줍니다(MCH-02-05).
export function ApplicantCards({
  applicants,
  busyUserId,
  onAccept,
  onReject,
}: ApplicantCardsProps) {
  return (
    <section aria-label="새 신청" className="flex flex-col gap-large">
      <h3 className="typography-headline-bold m-0 text-fg-neutral-default">
        새 신청 {applicants.length}
      </h3>
      {applicants.length === 0 ? (
        <p className="typography-body-regular m-0 flex h-40 items-center justify-center text-fg-neutral-tertiary">
          새로운 참가 신청이 없어요
        </p>
      ) : (
        <ul className="-mx-unit-16 my-0 flex list-none gap-small overflow-x-auto px-unit-16 py-0 [scrollbar-width:none]">
          {applicants.map((applicant) => (
            <li key={applicant.userId} className="relative shrink-0">
              <ProfileCard
                name={applicant.nickname}
                badge={
                  applicant.gender ? genderLabels[applicant.gender] : undefined
                }
                details={applicantDetails(applicant)}
                actions={{
                  disabled: busyUserId !== null,
                  onAccept: () => onAccept(applicant),
                  onReject: () => onReject(applicant),
                }}
              />
              {/* 카드의 버튼을 가리지 않도록 사진과 이름 자리만 덮는 링크입니다. */}
              <Link
                to={playerProfilePath(applicant.userId)}
                aria-label={`${applicant.nickname} 프로필 보기`}
                className="absolute inset-x-0 top-0 h-[104px] rounded-t-md"
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
