import { useNavigate, useParams } from "react-router";
import closeIcon from "../../assets/icons/sheet-close.svg";
import graphic from "../../assets/images/match-request-placeholder.png";
import { getOpenedMatch } from "@/apis/matchCreate";
import type { MatchCard } from "@/apis/matches.types";
import { listProposalGuests } from "@/apis/players";
import { StatusMessage } from "@/components/common/StatusMessage";
import { GuestCard } from "@/components/match-create/GuestCard";
import { BottomCTA } from "@/design-system/BottomCTA";
import { IconButton } from "@/design-system/IconButton";
import { PageLayout } from "@/design-system/PageLayout";
import { SummaryBox } from "@/design-system/SummaryBox";
import { SERVICE_HOME_PATH } from "@/features/auth/paths";
import { recommendGuests } from "@/features/match-create/guests";
import { ineligibleReason } from "@/features/match-detail/eligibility";
import {
  formatSummaryDate,
  formatSummaryTime,
  formatSummaryType,
} from "@/features/match-create/summary";
import { matchDetailPath } from "@/features/match/paths";
import { formatCareer, formatNtrp } from "@/features/player/format";
import { playerProfilePath } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

// HOME-04-03 매치 열기 완료: 방금 연 매치의 요약과 추천 게스트를 보여 줍니다.
// X는 홈으로, 아래 버튼은 매치 상세로 갑니다.

export default function MatchOpenedPage() {
  const navigate = useNavigate();
  const { matchId = "" } = useParams();
  const [match, reloadMatch] = useAsyncResource(
    matchId ? `opened-match:${matchId}` : null,
    () => getOpenedMatch(matchId),
  );

  return (
    <PageLayout
      header={
        <header className="box-border flex h-14 w-full items-center px-inset-large">
          <IconButton
            aria-label="닫기"
            icon={closeIcon}
            className="-ml-2.5"
            onClick={() => void navigate(SERVICE_HOME_PATH, { replace: true })}
          />
        </header>
      }
      footer={
        <div className="py-inset-medium">
          <BottomCTA
            primaryAction={{
              children: "매치 상세 보기",
              disabled: !matchId,
              onClick: () => void navigate(matchDetailPath(matchId)),
            }}
          />
        </div>
      }
    >
      <div className="flex flex-col items-center pt-[54px] pb-extra-large">
        <img src={graphic} alt="" className="block size-[140px] object-cover" />
        <div className="mt-large flex w-[162px] flex-col gap-small text-center break-keep">
          <h1 className="typography-title-bold m-0 text-fg-neutral-strong">
            매치 등록됨
          </h1>
          <p className="typography-body-regular m-0 text-fg-neutral-default">
            매치 현황에서 관리할 수 있어요
          </p>
        </div>

        <div className="mt-[44px] w-full">
          {match.status === "loading" && <StatusMessage kind="loading" />}
          {match.status === "error" && (
            <StatusMessage
              kind="error"
              message={match.message}
              onRetry={reloadMatch}
            />
          )}
          {match.status === "ready" && !match.data && (
            <StatusMessage kind="error" message="매치를 찾지 못했어요." />
          )}
          {match.status === "ready" && match.data && (
            <OpenedMatchDetails match={match.data} />
          )}
        </div>
      </div>
    </PageLayout>
  );
}

function OpenedMatchDetails({ match }: { match: MatchCard }) {
  return (
    <div className="flex w-full flex-col">
      <SummaryBox
        date={formatSummaryDate(match.startsAt)}
        time={formatSummaryTime(match.startsAt, match.endsAt)}
        region={match.courtDistrict}
        matchType={formatSummaryType(match)}
      />
      <RecommendedGuests match={match} />
    </div>
  );
}

function RecommendedGuests({ match }: { match: MatchCard }) {
  const navigate = useNavigate();
  const { authState } = useAuthContext();
  const myUserId =
    authState.status === "authenticated" ? authState.user.id : null;
  const [players, reloadPlayers] = useAsyncResource(
    `opened-match-guests:${match.id}`,
    listProposalGuests,
  );

  if (players.status === "loading") {
    return (
      <section aria-label="추천 게스트" className="mt-[56px]">
        <StatusMessage kind="loading" />
      </section>
    );
  }
  if (players.status === "error") {
    return (
      <section aria-label="추천 게스트" className="mt-[56px]">
        <StatusMessage
          kind="error"
          message={players.message}
          onRetry={reloadPlayers}
        />
      </section>
    );
  }

  const guests = recommendGuests(
    // 모집 조건(동성만, 성별 모집 인원, 선호 나이대, 권장 NTRP)에 맞아 신청할 수 있는 사람만 추천합니다.
    players.data.filter(
      (player) =>
        player.userId !== myUserId &&
        player.userId !== match.hostId &&
        ineligibleReason(match, player) === null,
    ),
    {
      courtDistrict: match.courtDistrict,
      startsAt: match.startsAt,
      format: match.format,
    },
  );
  if (guests.length === 0) return null;

  return (
    <section className="mt-[56px] flex flex-col gap-medium">
      <h2 className="typography-heading-bold m-0 text-fg-neutral-default">
        추천 게스트
      </h2>
      <ul className="m-0 grid list-none grid-cols-2 gap-small p-0">
        {guests.map(({ player, badge }) => (
          <li key={player.userId} className="min-w-0">
            <GuestCard
              name={`${player.nickname}님`}
              badge={badge}
              career={formatCareer(player.tennisStartedOn)}
              ntrp={formatNtrp(player.ntrp)}
              onClick={() => void navigate(playerProfilePath(player.userId))}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
