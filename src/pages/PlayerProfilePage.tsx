import { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import {
  getPlayerProfile,
  getPlayerRecentMatches,
  getPlayerStats,
} from "@/apis/players";
import { StatusMessage } from "@/components/common/StatusMessage";
import { MonthRankingCard } from "@/components/player/MonthRankingCard";
import { PlayerInfoSummary } from "@/components/player/PlayerInfoSummary";
import { RecentMatchList } from "@/components/player/RecentMatchList";
import { ReviewTagList } from "@/components/player/ReviewTagList";
import { Badge } from "@/design-system/Badge";
import { BottomCTA } from "@/design-system/BottomCTA";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { Profile } from "@/design-system/Profile";
import { TextButton } from "@/design-system/TextButton";
import {
  firstWithRest,
  formatCareer,
  formatNtrp,
  previousMonthLabel,
  shortDistrict,
  timeSlotLabels,
} from "@/features/player/format";
import { sortReviewTags } from "@/features/player/options";
import { PLAYER_SOCIAL_PATH, proposeEntry } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

const VISIBLE_TAGS = 3;

async function loadPlayer(targetUserId: string, myUserId: string) {
  const [player, stats, recentMatches, me] = await Promise.all([
    getPlayerProfile(targetUserId),
    getPlayerStats(targetUserId),
    getPlayerRecentMatches(targetUserId, 3),
    targetUserId === myUserId ? null : getPlayerProfile(myUserId),
  ]);
  return { player, stats, recentMatches, me };
}

// 플레이어 프로필. 소셜·나와 맞는 플레이어·랭킹에서 들어옵니다.
export default function PlayerProfilePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { userId: targetUserId = "" } = useParams();
  const { authState } = useAuthContext();
  const myUserId =
    authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(
    targetUserId && myUserId ? `${targetUserId}:${myUserId}` : null,
    () => loadPlayer(targetUserId, myUserId),
  );
  const [showAllTags, setShowAllTags] = useState(false);

  const data = resource.status === "ready" ? resource.data : null;
  const player = data?.player ?? null;
  const isMe = targetUserId === myUserId;
  const canPropose = Boolean(player?.acceptsProposals) && !isMe;

  function startProposal() {
    const myProfileCompleted = data?.me?.profileCompleted ?? false;
    const { to, state } = proposeEntry(myProfileCompleted, targetUserId);
    void navigate(to, { state });
  }

  const header = (
    <Header
      variant="subpage"
      title="플레이어"
      tone="strong"
      onBack={() =>
        location.key === "default"
          ? void navigate(PLAYER_SOCIAL_PATH)
          : void navigate(-1)
      }
    />
  );

  return (
    <PageLayout
      header={header}
      footer={
        data && player && !isMe ? (
          <div className="py-inset-medium">
            <BottomCTA
              primaryAction={{
                children: canPropose
                  ? "경기 제안하기"
                  : "지금은 제안을 받지 않아요",
                disabled: !canPropose,
                onClick: startProposal,
              }}
            />
          </div>
        ) : undefined
      }
    >
      {resource.status === "loading" && <StatusMessage kind="loading" />}
      {resource.status === "error" && (
        <div className="py-inset-large">
          <StatusMessage
            kind="error"
            message={`프로필을 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        </div>
      )}
      {data && !player && (
        <div className="py-inset-large">
          <StatusMessage kind="error" message="플레이어를 찾지 못했어요." />
        </div>
      )}

      {data && player && (
        <div className="flex flex-col gap-extra-large pt-inset-large pb-inset-extra-large">
          <section className="flex flex-col gap-large">
            <div className="flex items-center gap-large">
              <Profile size="M" alt={`${player.nickname} 프로필 사진`} />
              <div className="flex min-w-0 flex-col gap-small">
                <h2 className="typography-title-bold m-0 truncate text-fg-neutral-default">
                  {player.nickname}
                </h2>
                <div className="flex flex-wrap gap-micro">
                  {data.stats?.monthRank && (
                    <Badge variant="blue">랭킹 {data.stats.monthRank}위</Badge>
                  )}
                  {player.acceptsProposals && (
                    <Badge variant="brand">제안 받는 중</Badge>
                  )}
                  {data.stats?.lastMonthRank && (
                    <Badge variant="neutral">
                      {previousMonthLabel()} {data.stats.lastMonthRank}위
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <PlayerInfoSummary
              items={[
                {
                  label: "구력",
                  value: formatCareer(player.tennisStartedOn),
                },
                { label: "NTRP", value: formatNtrp(player.ntrp) },
                {
                  label: "활동 지역",
                  value: firstWithRest(
                    player.activityDistricts.map(shortDistrict),
                  ),
                },
                {
                  label: "선호 시간",
                  value: firstWithRest(
                    player.preferredTimeSlots.map(
                      (slot) => timeSlotLabels[slot],
                    ),
                  ),
                },
              ]}
            />
          </section>

          <section className="flex flex-col gap-medium">
            <h3 className="typography-headline-bold m-0 text-fg-neutral-default">
              이번 달 랭킹
            </h3>
            {data.stats ? (
              <MonthRankingCard stats={data.stats} isMe={isMe} />
            ) : (
              <StatusMessage kind="error" message="랭킹을 불러오지 못했어요." />
            )}
          </section>

          <section className="flex flex-col gap-medium">
            <h3 className="typography-headline-bold m-0 text-fg-neutral-default">
              최근 경기
            </h3>
            <RecentMatchList matches={data.recentMatches} />
          </section>

          <ReviewSection
            reviewCount={data.stats?.reviewCount ?? 0}
            tags={sortReviewTags(data.stats?.reviewTagCounts ?? {})}
            showAll={showAllTags}
            onToggle={() => setShowAllTags((current) => !current)}
          />
        </div>
      )}
    </PageLayout>
  );
}

function ReviewSection({
  reviewCount,
  tags,
  showAll,
  onToggle,
}: {
  reviewCount: number;
  tags: ReturnType<typeof sortReviewTags>;
  showAll: boolean;
  onToggle: () => void;
}) {
  return (
    <section className="flex flex-col gap-medium">
      <div className="flex items-center justify-between">
        <h3 className="typography-headline-bold m-0 text-fg-neutral-default">
          함께 친 사람 후기 {reviewCount}
        </h3>
        {tags.length > VISIBLE_TAGS && (
          <TextButton
            label={showAll ? "접기" : "전체 보기"}
            onClick={onToggle}
          />
        )}
      </div>
      <ReviewTagList
        tags={showAll ? tags : tags.slice(0, VISIBLE_TAGS)}
        showCounts={showAll}
      />
    </section>
  );
}
