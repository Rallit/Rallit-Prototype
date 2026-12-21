import { Link, useNavigate } from "react-router";
import historyIcon from "../../assets/icons/history.svg";
import forwardIcon from "../../assets/icons/forward-tertiary.svg";
import { listMyMatchHistory } from "@/apis/my";
import { getPlayerStats } from "@/apis/players";
import type { MatchHistoryItem } from "@/apis/my.types";
import { StatusMessage } from "@/components/common/StatusMessage";
import { TabLayout } from "@/components/common/TabLayout";
import { EmptyText } from "@/components/my/EmptyText";
import { HistoryRow } from "@/components/my/HistoryRow";
import { ProfileIdentity } from "@/components/my/ProfileIdentity";
import { SectionTitle } from "@/components/my/SectionTitle";
import {
  careerNtrpLabel,
  formatGenderAge,
  formatHistoryDate,
  hostedMatchStatusLabel,
  lastMonthRankBadge,
  pastMatchStatusLabel,
} from "@/features/my/format";
import {
  historyItemPath,
  hostedMatches,
  pastMatches,
} from "@/features/my/history";
import {
  MY_MATCHES_PATH,
  MY_PROFILE_PATH,
  MY_SETTINGS_PATH,
  myMatchesPath,
} from "@/features/my/paths";
import { matchFormatLabels } from "@/features/player/format";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

/** 마이 메인 카드에 보여 줄 최근 줄 수 */
const VISIBLE_ROWS = 3;

async function loadMy(userId: string) {
  const [stats, history] = await Promise.all([
    getPlayerStats(userId),
    listMyMatchHistory(),
  ]);
  return { stats, history };
}

// MY-01-01 마이 메인(3158:24442, 빈 상태 3285:35646).
// 내 프로필 요약, 지난 매치, 호스팅한 매치. Figma의 '환불 대기' 카드는 결제를 붙이지 않기로 해서 뺐습니다.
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
  const hosted = data ? hostedMatches(data.history) : [];

  return (
    <TabLayout title="마이" onSettings={() => void navigate(MY_SETTINGS_PATH)}>
      <div className="flex flex-col gap-medium pt-large pb-extra-large">
        <Link
          to={MY_PROFILE_PATH}
          className="flex items-center justify-between gap-medium rounded-lg bg-neutral-default p-inset-large no-underline"
        >
          <ProfileIdentity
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
          />
          <img src={forwardIcon} alt="" className="block size-5 shrink-0" />
        </Link>

        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`매치 기록을 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}
        {data && (
          <>
            <HistoryCard
              title="지난 매치"
              icon={historyIcon}
              to={MY_MATCHES_PATH}
              matches={past}
              statusLabel={pastMatchStatusLabel}
              emptyLines={[
                "아직 참여한 매치가 없어요",
                "랠릿에서 딱 맞는 매치를 찾아보세요!",
              ]}
            />
            <HistoryCard
              title="호스팅한 매치"
              to={myMatchesPath("host")}
              matches={hosted}
              statusLabel={hostedMatchStatusLabel}
              emptyLines={[
                "코트를 예약했다면, 직접 매치를 열어",
                "호스트가 되어보세요",
              ]}
            />
          </>
        )}
      </div>
    </TabLayout>
  );
}

type HistoryCardProps = {
  title: string;
  icon?: string;
  to: string;
  matches: MatchHistoryItem[];
  statusLabel: (match: MatchHistoryItem) => string;
  emptyLines: string[];
};

function HistoryCard({
  title,
  icon,
  to,
  matches,
  statusLabel,
  emptyLines,
}: HistoryCardProps) {
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-small rounded-lg bg-neutral-default p-inset-large"
    >
      <SectionTitle title={title} count={matches.length} icon={icon} to={to} />
      {matches.length === 0 ? (
        <EmptyText lines={emptyLines} />
      ) : (
        <div className="flex flex-col">
          {matches.slice(0, VISIBLE_ROWS).map((match) => (
            <HistoryRow
              key={match.id}
              courtName={match.courtName}
              dateLabel={formatHistoryDate(match.startsAt)}
              formatLabel={matchFormatLabels[match.format]}
              statusLabel={statusLabel(match)}
              muted={match.historyState === "CANCELED"}
              to={historyItemPath(match)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
