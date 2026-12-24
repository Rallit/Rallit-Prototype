import { useNavigate } from "react-router";
import historyIcon from "../../assets/icons/history.svg";
import { getPlayerLastMatchAt, listMyMatchHistory } from "@/apis/my";
import { getPlayerProfile, getPlayerStats } from "@/apis/players";
import { listMyRefunds } from "@/apis/refunds";
import { StatusMessage } from "@/components/common/StatusMessage";
import { TabLayout } from "@/components/common/TabLayout";
import { EmptyText } from "@/components/my/EmptyText";
import { HistoryRow } from "@/components/my/HistoryRow";
import { ProfileSummaryCard } from "@/components/my/ProfileSummaryCard";
import { SectionTitle } from "@/components/my/SectionTitle";
import { ActionButton } from "@/design-system/ActionButton";
import {
  careerNtrpLabel,
  formatGenderAge,
  formatHistoryDate,
  lastMatchLabel,
  lastMonthRankBadge,
  pastMatchStatusLabel,
  preferenceSentences,
} from "@/features/my/format";
import { historyItemPath, pastMatches } from "@/features/my/history";
import {
  MY_MATCHES_PATH,
  MY_PROFILE_EDIT_PATH,
  MY_REFUNDS_PATH,
  MY_SETTINGS_PATH,
} from "@/features/my/paths";
import { matchFormatLabels } from "@/features/player/format";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

/** 지난 매치 카드에 보여 줄 최근 줄 수 */
const VISIBLE_ROWS = 3;

async function loadMy(userId: string) {
  const [player, stats, lastMatchAt, history, refunds] = await Promise.all([
    getPlayerProfile(userId),
    getPlayerStats(userId),
    getPlayerLastMatchAt(userId),
    listMyMatchHistory(),
    listMyRefunds(),
  ]);
  return { player, stats, lastMatchAt, history, refunds };
}

// MY-01-01 마이 메인(3158:24442, 빈 상태 3285:35646).
// 내 프로필, 환불 관리, 지난 매치. 빈 상태 프레임처럼 진행 중인 환불이 없으면 '환불 관리' 줄을,
// 지난 매치가 없으면 그 아이콘을 숨깁니다.
export default function MyPage() {
  const navigate = useNavigate();
  const { authState } = useAuthContext();
  const user = authState.status === "authenticated" ? authState.user : null;
  const userId = user?.id ?? "";
  const [resource, reload] = useAsyncResource(userId || null, () =>
    loadMy(userId),
  );

  if (!user) return null;
  const data = resource.status === "ready" ? resource.data : null;
  const past = data ? pastMatches(data.history) : [];

  return (
    <TabLayout title="마이" onSettings={() => void navigate(MY_SETTINGS_PATH)}>
      <div className="flex flex-col gap-medium pt-large pb-extra-large">
        <ProfileSummaryCard
          nickname={user.nickname}
          rankBadge={lastMonthRankBadge(data?.stats?.lastMonthRank ?? null)}
          careerLabel={careerNtrpLabel(
            user.profile?.tennisStartedOn ?? null,
            user.profile?.ntrp ?? null,
          )}
          genderAgeLabel={formatGenderAge(
            user.profile?.gender ?? null,
            user.profile?.ageGroup ?? null,
          )}
          imageSrc={user.profileImageUrl}
          preferences={
            data?.player
              ? {
                  lastMatchLabel: lastMatchLabel(data.lastMatchAt),
                  ...preferenceSentences(data.player),
                }
              : null
          }
          action={
            <ActionButton
              variant="tertiary"
              fullWidth
              onClick={() => void navigate(MY_PROFILE_EDIT_PATH)}
            >
              프로필 수정하기
            </ActionButton>
          }
        />

        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`내 기록을 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}
        {data && data.refunds.length > 0 && (
          <section
            aria-label="환불 관리"
            className="rounded-lg bg-neutral-default p-inset-large"
          >
            <SectionTitle
              title="환불 관리"
              count={data.refunds.length}
              to={MY_REFUNDS_PATH}
            />
          </section>
        )}
        {data && (
          <section
            aria-label="지난 매치"
            className="flex flex-col gap-medium rounded-lg bg-neutral-default p-inset-large"
          >
            <SectionTitle
              title="지난 매치"
              count={past.length}
              icon={past.length > 0 ? historyIcon : undefined}
              to={MY_MATCHES_PATH}
            />
            {past.length === 0 ? (
              <EmptyText
                lines={[
                  "아직 참여한 매치가 없어요",
                  "랠릿에서 딱 맞는 매치를 찾아보세요!",
                ]}
              />
            ) : (
              <div className="flex flex-col">
                {past.slice(0, VISIBLE_ROWS).map((match) => (
                  <HistoryRow
                    key={match.id}
                    courtName={match.courtName}
                    dateLabel={formatHistoryDate(match.startsAt)}
                    formatLabel={matchFormatLabels[match.format]}
                    statusLabel={pastMatchStatusLabel(match)}
                    muted={match.historyState === "CANCELED"}
                    to={historyItemPath(match)}
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </TabLayout>
  );
}
