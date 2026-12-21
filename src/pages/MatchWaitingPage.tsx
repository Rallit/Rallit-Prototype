import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { cancelMatchApplication, listMyMatchStatus } from "@/apis/matches";
import type { MyMatch } from "@/apis/matches.types";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { EndedApplicationList } from "@/components/match/EndedApplicationList";
import { MyMatchCard } from "@/components/match/MyMatchCard";
import { Badge } from "@/design-system/Badge";
import { Dialog } from "@/design-system/Dialog";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { TextButton } from "@/design-system/TextButton";
import { matchProgressPath } from "@/features/match/paths";
import {
  cancelApplicationCopy,
  endedApplications,
  formatRemaining,
  responseDeadline,
  waitingMatches,
} from "@/features/match/status";
import { errorMessage } from "@/features/player/format";
import { MATCH_STATUS_PATH } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

/** 남은 시간 표시를 다시 그리는 간격 */
const TICK_MS = 30_000;

// 참여 대기 전체보기(MCH-01-02): 수락 대기(남은 시간과 [신청 취소])와 만료된 신청(7일).
export default function MatchWaitingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(
    userId || null,
    listMyMatchStatus,
  );
  const [cancelTarget, setCancelTarget] = useState<MyMatch | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<PageToastState>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  const matches = resource.status === "ready" ? resource.data : [];
  const waiting = waitingMatches(matches);
  const ended = endedApplications(matches, now);
  const copy = cancelTarget
    ? cancelApplicationCopy(cancelTarget.mySource, "waiting")
    : null;

  async function cancelApplication(match: MyMatch) {
    const done = cancelApplicationCopy(match.mySource, "waiting").done;
    setBusy(true);
    try {
      await cancelMatchApplication(match.id);
      setToast({ message: done });
    } catch (error) {
      setToast({ message: errorMessage(error), error: true });
    } finally {
      setBusy(false);
      setCancelTarget(null);
      reload();
    }
  }

  return (
    <PageLayout
      background="weak"
      header={
        <Header
          variant="subpage"
          title="참여 대기"
          onBack={() =>
            location.key === "default"
              ? void navigate(MATCH_STATUS_PATH, { replace: true })
              : void navigate(-1)
          }
        />
      }
    >
      <div className="flex flex-col gap-extra-large pt-inset-extra-large pb-inset-extra-large">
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
              <h2 className="typography-heading-bold m-0 text-fg-neutral-default">
                수락 대기 {waiting.length}
              </h2>
              {waiting.length === 0 ? (
                <p className="typography-body-regular m-0 py-inset-extra-large text-center text-fg-neutral-tertiary">
                  호스트의 답을 기다리는 신청이 없어요
                </p>
              ) : (
                <div className="flex flex-col gap-large">
                  {waiting.map((match) => (
                    <MyMatchCard
                      key={match.id}
                      match={match}
                      to={matchProgressPath(match.id)}
                      badges={
                        <Badge variant="brand">
                          {formatRemaining(responseDeadline(match), now)}
                        </Badge>
                      }
                      footer={
                        <TextButton
                          label="신청 취소"
                          disabled={busy}
                          onClick={() => setCancelTarget(match)}
                          className="self-end"
                        />
                      }
                    />
                  ))}
                </div>
              )}
            </section>

            {ended.length > 0 && <EndedApplicationList matches={ended} />}
          </>
        )}
      </div>

      <Dialog
        open={cancelTarget !== null}
        title={copy?.title ?? ""}
        description={copy?.description}
        confirmLabel="취소하기"
        cancelLabel="돌아가기"
        confirmDisabled={busy}
        onConfirm={() => {
          if (cancelTarget) void cancelApplication(cancelTarget);
        }}
        onCancel={() => {
          if (!busy) setCancelTarget(null);
        }}
      />
      <PageToast toast={toast} onDismiss={() => setToast(null)} bottom="page" />
    </PageLayout>
  );
}
