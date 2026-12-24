import { useState } from "react";
import {
  Navigate,
  useNavigate,
  useNavigationType,
  useParams,
} from "react-router";
import reportIcon from "../../assets/icons/report.svg";
import { followPlayer, listFollowedIds, unfollowPlayer } from "@/apis/follows";
import { listOpenMatches } from "@/apis/matches";
import { getPlayerLastMatchAt } from "@/apis/my";
import { getPlayerProfile, getPlayerStats } from "@/apis/players";
import { getPlayerRanking } from "@/apis/rankings";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { HostedMatchesSheet } from "@/components/my/HostedMatchesSheet";
import { LikeButton } from "@/components/my/LikeButton";
import { MyHeader } from "@/components/my/MyHeader";
import { ProfileSummaryCard } from "@/components/my/ProfileSummaryCard";
import { RankingSummaryCard } from "@/components/my/RankingSummaryCard";
import { SectionTitle } from "@/components/my/SectionTitle";
import { SlideUpPage } from "@/components/proposal/SlideUpPage";
import { ActionButton } from "@/design-system/ActionButton";
import { IconButton } from "@/design-system/IconButton";
import { PageLayout } from "@/design-system/PageLayout";
import {
  careerNtrpLabel,
  formatGenderAge,
  lastMatchLabel,
  lastMonthRankBadge,
  preferenceSentences,
} from "@/features/my/format";
import { rankingSummaries } from "@/features/my/ranking";
import { errorMessage } from "@/features/player/format";
import {
  MY_PATH,
  PLAYER_SOCIAL_PATH,
  proposePath,
} from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";
import { useProposeReturn } from "@/hooks/useProposeReturn";

async function loadPlayer(userId: string) {
  const [player, stats, weekRows, lastMatchAt, hostedMatches, followedIds] =
    await Promise.all([
      getPlayerProfile(userId),
      getPlayerStats(userId),
      getPlayerRanking("WEEK"),
      getPlayerLastMatchAt(userId),
      listOpenMatches({ hostId: userId }),
      listFollowedIds(),
    ]);
  return {
    player,
    stats,
    rankings: rankingSummaries(userId, stats, weekRows),
    lastMatchAt,
    hostedMatches,
    followed: followedIds.includes(userId),
  };
}

// MY-01-08 공개 프로필(4359:39001). 다른 사람이 볼 때의 화면이라, 내 프로필을 누르면 마이로 보냅니다.
// 새로 열 때만 아래에서 위로 올라오고, 매치 상세나 매치 제안에서 돌아올 때는 움직이지 않습니다.
export default function PlayerProfilePage() {
  const { userId = "" } = useParams();
  const { authState } = useAuthContext();
  const myUserId =
    authState.status === "authenticated" ? authState.user.id : "";
  const navigationType = useNavigationType();
  const [slideUp] = useState(navigationType === "PUSH");

  if (!myUserId) return null;
  if (userId === myUserId) return <Navigate to={MY_PATH} replace />;
  const profile = <PlayerProfile key={userId} userId={userId} />;
  return slideUp ? <SlideUpPage>{profile}</SlideUpPage> : profile;
}

// 사진은 저장하지 않으므로 항상 기본 사진입니다. 신고를 받는 기능은 없어 베타 연락 창구를 안내합니다.
// 성별·연령대는 Figma('여성, 20대')대로 다른 사용자에게도 보여 줍니다(README 개인정보 표).
function PlayerProfile({ userId }: { userId: string }) {
  const navigate = useNavigate();
  // 매치 제안을 보내면 이 프로필로 돌아와 토스트를 띄웁니다.
  const { routeToast, goBack, proposeState } =
    useProposeReturn(PLAYER_SOCIAL_PATH);
  const [resource, reload] = useAsyncResource(userId, () => loadPlayer(userId));
  /** 하트를 누른 뒤의 값. 아직 누르지 않았으면 null이고 불러온 값을 씁니다. */
  const [followedNow, setFollowedNow] = useState<boolean | null>(null);
  const [savingFollow, setSavingFollow] = useState(false);
  const [hostedOpen, setHostedOpen] = useState(false);
  const [toast, setToast] = useState<PageToastState>(routeToast);

  const data = resource.status === "ready" ? resource.data : null;
  const player = data?.player ?? null;
  const stats = data?.stats ?? null;
  const followed = followedNow ?? data?.followed ?? false;
  const headToHead = {
    wins: stats?.myWinsAgainst ?? 0,
    losses: stats?.myLossesAgainst ?? 0,
  };

  async function toggleFollow() {
    if (savingFollow) return;
    const next = !followed;
    setFollowedNow(next);
    setSavingFollow(true);
    try {
      await (next ? followPlayer(userId) : unfollowPlayer(userId));
    } catch (error) {
      setFollowedNow(!next);
      setToast({
        message: `바꾸지 못했어요. ${errorMessage(error)}`,
        error: true,
      });
    } finally {
      setSavingFollow(false);
    }
  }

  return (
    <PageLayout
      background="weak"
      header={
        <MyHeader
          title="프로필"
          leading="close"
          onLeading={goBack}
          trailing={
            <IconButton
              aria-label="신고하기"
              icon={reportIcon}
              iconColor="var(--fg-neutral-secondary)"
              className="-mr-2.5"
              onClick={() =>
                setToast({
                  message: "신고할 내용은 베타 연락 창구로 알려 주세요",
                })
              }
            />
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
              preferences={{
                lastMatchLabel: lastMatchLabel(data.lastMatchAt),
                ...preferenceSentences(player),
              }}
              trailing={
                <LikeButton
                  liked={followed}
                  nickname={player.nickname}
                  onToggle={() => void toggleFollow()}
                />
              }
              action={
                player.acceptsProposals && (
                  <ActionButton
                    size="M"
                    fullWidth
                    onClick={() =>
                      void navigate(proposePath(userId), {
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
              summaries={data.rankings}
              headToHead={
                headToHead.wins + headToHead.losses > 0 ? headToHead : null
              }
            />

            <section
              aria-label="호스팅 매치"
              className="rounded-lg bg-neutral-default p-inset-large"
            >
              <SectionTitle
                title="호스팅 매치"
                onClick={() => setHostedOpen(true)}
              />
            </section>
          </>
        )}
      </div>
      <HostedMatchesSheet
        open={hostedOpen}
        matches={data?.hostedMatches ?? []}
        onClose={() => setHostedOpen(false)}
      />
      <PageToast toast={toast} onDismiss={() => setToast(null)} bottom="page" />
    </PageLayout>
  );
}
