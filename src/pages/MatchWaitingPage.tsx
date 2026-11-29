import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  cancelMatchApplication,
  listMyMatches,
  payMatchFee,
} from "@/apis/matches";
import type { MyMatch } from "@/apis/matches.types";
import { NoticeCard } from "@/components/common/NoticeCard";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { EndedApplicationList } from "@/components/match/EndedApplicationList";
import { MatchInfoCard } from "@/components/match/MatchInfoCard";
import { ActionButton } from "@/design-system/ActionButton";
import { Badge } from "@/design-system/Badge";
import { Dialog } from "@/design-system/Dialog";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { TextButton } from "@/design-system/TextButton";
import {
  endedApplications,
  matchBadgeLabel,
  paymentPendingMatches,
  pendingApplications,
} from "@/features/match/status";
import {
  errorMessage,
  formatDday,
  formatDeadline,
  formatMatchDateTime,
} from "@/features/player/format";
import { MATCH_STATUS_PATH } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

// 참여 대기 전체보기: 입금 대기([입금하기] 체험), 수락 대기([신청 취소]), 끝난 신청(7일).
export default function MatchWaitingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(userId || null, listMyMatches);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<MyMatch | null>(null);
  const [toast, setToast] = useState<PageToastState>(null);

  const matches = resource.status === "ready" ? resource.data : [];
  const payments = paymentPendingMatches(matches);
  const pendings = pendingApplications(matches);
  const ended = endedApplications(matches);

  async function run(id: string, action: () => Promise<void>, message: string) {
    setBusyId(id);
    try {
      await action();
      setToast({ message });
      reload();
    } catch (error) {
      setToast({ message: errorMessage(error), error: true });
      reload();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <PageLayout
      background="weak"
      header={
        <Header
          variant="subpage"
          title="참여 대기"
          tone="strong"
          onBack={() =>
            location.key === "default"
              ? void navigate(MATCH_STATUS_PATH)
              : void navigate(-1)
          }
        />
      }
    >
      <div className="flex flex-col gap-extra-large pt-inset-small pb-inset-extra-large">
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
            {payments.length === 0 &&
              pendings.length === 0 &&
              ended.length === 0 && (
                <NoticeCard
                  title="참여 대기 중인 신청이 없어요"
                  description="매치에 신청하거나 받은 제안을 수락하면 여기에 보여요"
                />
              )}

            {payments.length > 0 && (
              <section className="flex flex-col gap-medium">
                <h2 className="typography-headline-bold m-0 text-fg-neutral-default">
                  입금 대기 {payments.length}
                </h2>
                {payments.map((match) => (
                  <div key={match.id} className="flex flex-col gap-small">
                    {match.paymentDueAt && (
                      <div className="flex items-center gap-small">
                        <Badge variant="brand">
                          {formatDday(match.paymentDueAt)}
                        </Badge>
                        <span className="typography-label-r-medium text-fg-neutral-secondary">
                          {formatDeadline(match.paymentDueAt)}까지 입금해 주세요
                        </span>
                      </div>
                    )}
                    <article className="flex flex-col gap-large rounded-lg bg-neutral-default p-inset-large">
                      <MatchInfoCard match={match} />
                      <ActionButton
                        size="M"
                        fullWidth
                        disabled={busyId === match.id}
                        onClick={() =>
                          void run(
                            match.id,
                            () => payMatchFee(match.id),
                            "입금했어요. 참가가 확정됐어요",
                          )
                        }
                      >
                        {busyId === match.id ? "입금하는 중" : "입금하기"}
                      </ActionButton>
                    </article>
                  </div>
                ))}
                <p className="typography-caption-s-regular m-0 break-keep text-fg-neutral-tertiary">
                  프로토타입에서는 실제 결제 없이 입금된 것으로 처리돼요.
                </p>
              </section>
            )}

            {pendings.length > 0 && (
              <section className="flex flex-col gap-medium">
                <h2 className="typography-headline-bold m-0 text-fg-neutral-default">
                  수락 대기 {pendings.length}
                </h2>
                {pendings.map((match) => (
                  <article
                    key={match.id}
                    className="flex flex-col rounded-lg bg-neutral-default"
                  >
                    <div className="p-inset-large">
                      <MatchInfoCard
                        match={match}
                        leadingBadge={
                          <Badge variant="brand">
                            {matchBadgeLabel(match)}
                          </Badge>
                        }
                      />
                    </div>
                    <div className="flex justify-end border-x-0 border-t border-b-0 border-solid border-stroke-neutral-weak px-inset-large">
                      <TextButton
                        label="신청 취소"
                        disabled={busyId === match.id}
                        onClick={() => setCancelTarget(match)}
                      />
                    </div>
                  </article>
                ))}
              </section>
            )}

            {ended.length > 0 && (
              <section className="flex flex-col gap-medium">
                <h2 className="typography-headline-bold m-0 text-fg-neutral-default">
                  끝난 신청
                </h2>
                <EndedApplicationList matches={ended} />
                <p className="typography-caption-r-regular m-0 text-fg-neutral-tertiary">
                  끝난 신청은 7일 뒤 목록에서 사라져요
                </p>
              </section>
            )}
          </>
        )}
      </div>

      <Dialog
        open={cancelTarget !== null}
        title="신청을 취소할까요?"
        description={
          cancelTarget
            ? `${formatMatchDateTime(cancelTarget.startsAt)} ${cancelTarget.courtName} 신청이 취소돼요.`
            : undefined
        }
        confirmLabel="신청 취소"
        cancelLabel="닫기"
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          const target = cancelTarget;
          setCancelTarget(null);
          if (target) {
            void run(
              target.id,
              () => cancelMatchApplication(target.id),
              "신청을 취소했어요",
            );
          }
        }}
      />
      <PageToast toast={toast} onDismiss={() => setToast(null)} bottom="page" />
    </PageLayout>
  );
}
