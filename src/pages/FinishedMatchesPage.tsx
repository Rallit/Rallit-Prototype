import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { listMyFinishedMatches } from "@/apis/home";
import { AlertBadge } from "@/components/common/AlertBadge";
import { MatchCard } from "@/components/common/MatchCard";
import { MatchListError } from "@/components/home/MatchListError";
import { MatchListSkeleton } from "@/components/home/MatchListSkeleton";
import { Badge } from "@/design-system/Badge";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { SERVICE_HOME_PATH } from "@/features/auth/paths";
import { openFinishedMatches, remainingLabel } from "@/features/home/finished";
import { matchConditionDetails } from "@/features/home/labels";
import { resultInputPath } from "@/features/match/paths";
import { formatMatchDateTime, formatWon } from "@/features/player/format";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

/** 남은 시간 배지를 이 간격으로 다시 계산합니다. */
const TICK_MS = 15_000;

// MCH-05-00 종료 매치(4634:40917): 끝난 지 72시간 안이라 결과를 기록할 수 있는 내 매치입니다.
// 배지는 기록이 확정될 때까지 남은 시간이고, 누르면 결과 기록 화면으로 갑니다.
export default function FinishedMatchesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authState } = useAuthContext();
  const userId =
    authState.status === "authenticated" ? authState.user.id : null;
  const [resource, reload] = useAsyncResource(userId, listMyFinishedMatches);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  const matches =
    resource.status === "ready" ? openFinishedMatches(resource.data, now) : [];

  return (
    <PageLayout
      background="weak"
      header={
        <Header
          variant="subpage"
          title="종료 매치"
          onBack={() =>
            // 주소로 바로 들어와 앞 기록이 없으면 홈으로 갑니다.
            location.key === "default"
              ? void navigate(SERVICE_HOME_PATH, { replace: true })
              : void navigate(-1)
          }
        />
      }
    >
      <div className="py-inset-large">
        {resource.status === "loading" && <MatchListSkeleton />}
        {resource.status === "error" && <MatchListError onRetry={reload} />}
        {resource.status === "ready" && matches.length === 0 && (
          <p className="typography-body-regular m-0 py-inset-extra-large text-center text-fg-neutral-tertiary">
            결과를 입력할 매치가 없어요
          </p>
        )}
        {matches.length > 0 && (
          <ul className="m-0 flex list-none flex-col gap-small p-0">
            {matches.map((match) => {
              const { label, urgent } = remainingLabel(match.closesAt, now);
              return (
                <li key={match.matchId}>
                  <MatchCard
                    to={resultInputPath(match.matchId)}
                    dateLabel={formatMatchDateTime(match.startsAt)}
                    courtName={match.courtName}
                    details={matchConditionDetails(match)}
                    priceLabel={formatWon(match.feePerPerson)}
                    badges={
                      urgent ? (
                        <AlertBadge>{label}</AlertBadge>
                      ) : (
                        <Badge>{label}</Badge>
                      )
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </PageLayout>
  );
}
