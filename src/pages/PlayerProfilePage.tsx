import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import reportIcon from "../../assets/icons/report.svg";
import { listOpenMatches } from "@/apis/matches";
import { getPlayerLastMatchAt } from "@/apis/my";
import { getPlayerProfile, getPlayerStats } from "@/apis/players";
import { MatchCard } from "@/components/common/MatchCard";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { EmptyText } from "@/components/my/EmptyText";
import { MyHeader } from "@/components/my/MyHeader";
import { ProfileSummaryCard } from "@/components/my/ProfileSummaryCard";
import { RankingSummaryCard } from "@/components/my/RankingSummaryCard";
import { ReviewTagChips } from "@/components/my/ReviewTagChips";
import { SectionTitle } from "@/components/my/SectionTitle";
import { ActionButton } from "@/design-system/ActionButton";
import { Badge } from "@/design-system/Badge";
import { IconButton } from "@/design-system/IconButton";
import { PageLayout } from "@/design-system/PageLayout";
import { TextButton } from "@/design-system/TextButton";
import {
  careerNtrpLabel,
  formatGenderAge,
  lastMatchLabel,
  lastMonthRankBadge,
  matchCardDetails,
  matchCardPrice,
  openMatchBadgeLabel,
  preferenceSentences,
} from "@/features/my/format";
import { matchDetailPath, matchManagePath } from "@/features/match/paths";
import { formatMatchDateTime, reviewTagLabels } from "@/features/player/format";
import { sortReviewTags } from "@/features/player/options";
import { PLAYER_SOCIAL_PATH, proposePath } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useProposeReturn } from "@/hooks/useProposeReturn";
import { useAuthContext } from "@/hooks/useAuthContext";

/** 받은 후기 태그를 처음에 몇 개 보여 줄지 (Figma 3개) */
const VISIBLE_TAGS = 3;
/** 호스팅 매치 카드 수 */
const VISIBLE_HOSTED = 3;

async function loadPlayer(targetUserId: string) {
  const [player, stats, lastMatchAt, hostedMatches] = await Promise.all([
    getPlayerProfile(targetUserId),
    getPlayerStats(targetUserId),
    getPlayerLastMatchAt(targetUserId),
    listOpenMatches({ hostId: targetUserId }),
  ]);
  return { player, stats, lastMatchAt, hostedMatches };
}

// MY-01-06 프로필(다른 사람이 볼 때, 3195:33798).
// 소셜·나와 맞는 플레이어·랭킹·지난 매치의 함께한 사람에서 들어옵니다.
// 사진은 저장하지 않으므로 항상 기본 사진입니다. 신고는 아직 받을 곳이 없어 안내만 띄웁니다.
// 성별·연령대는 Figma('여성, 20대')대로 다른 사용자에게도 보여 줍니다(README 개인정보 표).
export default function PlayerProfilePage() {
  const navigate = useNavigate();
  const { userId: targetUserId = "" } = useParams();
  // 매치 제안을 보내면 이 프로필로 돌아와 토스트를 띄웁니다.
  const { routeToast, goBack, proposeState } =
    useProposeReturn(PLAYER_SOCIAL_PATH);
  const { authState } = useAuthContext();
  const myUserId =
    authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(
    targetUserId && myUserId ? `${targetUserId}:${myUserId}` : null,
    () => loadPlayer(targetUserId),
  );
  const [showAllTags, setShowAllTags] = useState(false);
  const [toast, setToast] = useState<PageToastState>(routeToast);

  const data = resource.status === "ready" ? resource.data : null;
  const player = data?.player ?? null;
  const stats = data?.stats ?? null;
  const isMe = targetUserId === myUserId;
  const canPropose = Boolean(player?.acceptsProposals) && !isMe;
  const headToHeadTotal =
    (stats?.myWinsAgainst ?? 0) + (stats?.myLossesAgainst ?? 0);
  const tags = sortReviewTags(stats?.reviewTagCounts ?? {});

  return (
    <PageLayout
      background="weak"
      header={
        <MyHeader
          title="프로필"
          leading="close"
          onLeading={goBack}
          trailing={
            !isMe && (
              <IconButton
                aria-label="신고하기"
                icon={reportIcon}
                className="-mr-2.5"
                onClick={() =>
                  setToast({
                    message: "신고 기능은 준비 중이에요",
                    error: true,
                  })
                }
              />
            )
          }
        />
      }
    >
      <div className="flex flex-col gap-medium pt-medium pb-extra-large">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`프로필을 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}
        {data && !player && (
          <StatusMessage kind="error" message="플레이어를 찾지 못했어요." />
        )}

        {data && player && (
          <>
            <ProfileSummaryCard
              nickname={player.nickname}
              rankBadge={lastMonthRankBadge(stats?.lastMonthRank ?? null)}
              careerLabel={careerNtrpLabel(player.tennisStartedOn, player.ntrp)}
              genderAgeLabel={formatGenderAge(player.gender, player.ageGroup)}
              lastMatchLabel={lastMatchLabel(data.lastMatchAt)}
              {...preferenceSentences(player)}
              action={
                canPropose && (
                  <ActionButton
                    size="M"
                    fullWidth
                    onClick={() =>
                      void navigate(proposePath(targetUserId), {
                        state: proposeState,
                      })
                    }
                  >
                    매치 제안하기
                  </ActionButton>
                )
              }
            />

            <RankingSummaryCard
              monthRank={stats?.monthRank ?? null}
              monthPoints={stats?.monthPoints ?? 0}
              monthRankChange={stats?.monthRankChange ?? null}
              monthMatches={stats?.monthMatches ?? 0}
              monthWins={stats?.monthWins ?? 0}
              monthLosses={stats?.monthLosses ?? 0}
              headToHead={
                !isMe && headToHeadTotal > 0
                  ? {
                      wins: stats?.myWinsAgainst ?? 0,
                      losses: stats?.myLossesAgainst ?? 0,
                    }
                  : null
              }
            />

            <section
              aria-label="호스팅 매치"
              className="flex flex-col gap-medium rounded-lg bg-neutral-default p-inset-large"
            >
              <SectionTitle title="호스팅 매치" />
              {data.hostedMatches.length === 0 ? (
                <EmptyText
                  lines={["지금 모집 중인 매치가 없어요"]}
                  className="h-20"
                />
              ) : (
                <div className="flex flex-col gap-small">
                  {data.hostedMatches.slice(0, VISIBLE_HOSTED).map((match) => (
                    <MatchCard
                      key={match.id}
                      dateLabel={formatMatchDateTime(match.startsAt)}
                      courtName={match.courtName}
                      details={matchCardDetails(match)}
                      priceLabel={matchCardPrice(match)}
                      badges={<Badge>{openMatchBadgeLabel(match)}</Badge>}
                      to={
                        isMe
                          ? matchManagePath(match.id)
                          : matchDetailPath(match.id)
                      }
                    />
                  ))}
                </div>
              )}
            </section>

            <section
              aria-label="받은 후기"
              className="flex flex-col gap-medium rounded-lg bg-neutral-default p-inset-large"
            >
              <div className="flex items-center justify-between gap-small">
                <SectionTitle
                  title="받은 후기"
                  count={stats?.reviewCount ?? 0}
                />
                {tags.length > VISIBLE_TAGS && (
                  <TextButton
                    label={showAllTags ? "접기" : "전체 보기"}
                    onClick={() => setShowAllTags((current) => !current)}
                  />
                )}
              </div>
              {tags.length === 0 ? (
                <EmptyText
                  lines={["아직 받은 후기가 없어요"]}
                  className="h-20"
                />
              ) : (
                <ReviewTagChips
                  labels={(showAllTags
                    ? tags
                    : tags.slice(0, VISIBLE_TAGS)
                  ).map(([tag]) => reviewTagLabels[tag])}
                />
              )}
            </section>
          </>
        )}
      </div>
      <PageToast toast={toast} onDismiss={() => setToast(null)} bottom="page" />
    </PageLayout>
  );
}
