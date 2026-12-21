import { useLocation, useNavigate } from "react-router";
import { getPlayerLastMatchAt } from "@/apis/my";
import { getPlayerProfile, getPlayerStats } from "@/apis/players";
import { StatusMessage } from "@/components/common/StatusMessage";
import { ProfileSummaryCard } from "@/components/my/ProfileSummaryCard";
import { RankingSummaryCard } from "@/components/my/RankingSummaryCard";
import { ActionButton } from "@/design-system/ActionButton";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import {
  careerNtrpLabel,
  formatGenderAge,
  lastMatchLabel,
  lastMonthRankBadge,
  preferenceSentences,
} from "@/features/my/format";
import { MY_PROFILE_EDIT_PATH } from "@/features/my/paths";
import { MY_PATH } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

async function loadMyProfile(userId: string) {
  const [player, stats, lastMatchAt] = await Promise.all([
    getPlayerProfile(userId),
    getPlayerStats(userId),
    getPlayerLastMatchAt(userId),
  ]);
  return { player, stats, lastMatchAt };
}

// MY-01-02 내 프로필(3158:24631).
// 다른 사람에게 보이는 내 프로필과 이번 달 랭킹입니다.
// Figma의 호스팅 매치 카드는 디자이너 주석("내 시점에서는 빼고 MY-01-06 뷰어 시점에서만")에 따라 공개 프로필에만 둡니다.
export default function MyProfilePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authState } = useAuthContext();
  const user = authState.status === "authenticated" ? authState.user : null;
  const userId = user?.id ?? "";
  const [resource, reload] = useAsyncResource(userId || null, () =>
    loadMyProfile(userId),
  );

  if (!user) return null;
  const data = resource.status === "ready" ? resource.data : null;
  const sentences = preferenceSentences(
    data?.player ?? {
      preferredTimeSlots: [],
      activityDistricts: [],
      preferredFormats: [],
    },
  );
  const stats = data?.stats ?? null;

  return (
    <PageLayout
      background="weak"
      header={
        <Header
          variant="subpage"
          title="프로필"
          onBack={() =>
            void (location.key === "default" ? navigate(MY_PATH) : navigate(-1))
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
        {data && (
          <>
            <ProfileSummaryCard
              nickname={user.nickname}
              rankBadge={lastMonthRankBadge(stats?.lastMonthRank ?? null)}
              careerLabel={careerNtrpLabel(
                user.profile?.tennisStartedOn ?? null,
                user.profile?.ntrp ?? null,
              )}
              genderAgeLabel={formatGenderAge(
                user.profile?.gender ?? null,
                user.profile?.ageGroup ?? null,
              )}
              imageSrc={user.profileImageUrl}
              lastMatchLabel={lastMatchLabel(data.lastMatchAt)}
              {...sentences}
              action={
                <ActionButton
                  variant="tertiary"
                  size="S"
                  fullWidth
                  onClick={() => void navigate(MY_PROFILE_EDIT_PATH)}
                >
                  프로필 수정
                </ActionButton>
              }
            />
            <RankingSummaryCard
              monthRank={stats?.monthRank ?? null}
              monthPoints={stats?.monthPoints ?? 0}
              monthRankChange={stats?.monthRankChange ?? null}
              monthMatches={stats?.monthMatches ?? 0}
              monthWins={stats?.monthWins ?? 0}
              monthLosses={stats?.monthLosses ?? 0}
            />
          </>
        )}
      </div>
    </PageLayout>
  );
}
