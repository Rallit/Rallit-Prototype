import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { listMyMatchStatus } from "@/apis/matches";
import { StatusMessage } from "@/components/common/StatusMessage";
import { EndedApplicationList } from "@/components/match/EndedApplicationList";
import { MyMatchCard, RecruitingBadges } from "@/components/match/MyMatchCard";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { matchProgressPath } from "@/features/match/paths";
import { endedApplications, waitingMatches } from "@/features/match/status";
import { MATCH_STATUS_PATH } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

// 참여 대기 전체보기(MCH-01-02): 수락 대기와 만료된 신청(7일).
// 신청 취소는 카드를 눌러 들어가는 신청 현황(MCH-03-01)에서 합니다.
export default function MatchWaitingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(
    userId || null,
    listMyMatchStatus,
  );
  const [now] = useState(() => Date.now());

  const matches = resource.status === "ready" ? resource.data : [];
  const waiting = waitingMatches(matches);
  const ended = endedApplications(matches, now);

  return (
    <PageLayout
      background="weak"
      header={
        <div className="bg-neutral-default">
          <Header
            variant="subpage"
            title="참여 대기"
            onBack={() =>
              location.key === "default"
                ? void navigate(MATCH_STATUS_PATH, { replace: true })
                : void navigate(-1)
            }
          />
        </div>
      }
    >
      <div className="flex flex-col gap-extra-large pt-inset-large-plus pb-inset-extra-large">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`참여 대기를 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}

        {resource.status === "ready" && (
          <>
            <section
              aria-label="수락 대기"
              className="flex flex-col gap-medium"
            >
              <h2 className="typography-heading-bold m-0 text-fg-neutral-strong">
                수락 대기 {waiting.length}
              </h2>
              {waiting.length === 0 ? (
                <p className="typography-body-regular m-0 py-inset-extra-large text-center text-fg-neutral-tertiary">
                  호스트의 답을 기다리는 신청이 없어요
                </p>
              ) : (
                <div className="flex flex-col gap-small">
                  {waiting.map((match) => (
                    <MyMatchCard
                      key={match.id}
                      match={match}
                      to={matchProgressPath(match.id)}
                      badges={<RecruitingBadges match={match} />}
                    />
                  ))}
                </div>
              )}
            </section>

            {ended.length > 0 && <EndedApplicationList matches={ended} />}
          </>
        )}
      </div>
    </PageLayout>
  );
}
