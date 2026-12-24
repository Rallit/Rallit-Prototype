import { useLocation, useNavigate } from "react-router";
import { getMyRefundAccount, listMyRefunds } from "@/apis/refunds";
import { AlertBadge } from "@/components/common/AlertBadge";
import { MatchCard } from "@/components/common/MatchCard";
import { StatusMessage } from "@/components/common/StatusMessage";
import { EmptyText } from "@/components/my/EmptyText";
import { RefundAccountCard } from "@/components/my/RefundAccountCard";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { matchConditionDetails } from "@/features/home/labels";
import { matchCardPrice } from "@/features/my/format";
import { MY_REFUND_ACCOUNT_PATH, myMatchDetailPath } from "@/features/my/paths";
import { refundElapsedLabel } from "@/features/my/refund";
import { formatMatchDateTime } from "@/features/player/format";
import { MY_PATH } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

async function loadRefunds(userId: string) {
  const [account, refunds] = await Promise.all([
    getMyRefundAccount(userId),
    listMyRefunds(),
  ]);
  return { account, refunds };
}

// MY-01-06 환불 관리(4592:47188).
// 결제를 붙이지 않아 실제 앱에서는 진행 중인 환불이 늘 0건입니다. 계좌는 앱을 연 동안만 기억합니다(apis/refunds.ts).
export default function RefundsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authState } = useAuthContext();
  const userId =
    authState.status === "authenticated" ? authState.user.id : null;
  const [resource, reload] = useAsyncResource(userId, () =>
    loadRefunds(userId ?? ""),
  );

  return (
    <PageLayout
      background="weak"
      header={
        <Header
          variant="subpage"
          title="환불 관리"
          onBack={() =>
            void (location.key === "default"
              ? navigate(MY_PATH, { replace: true })
              : navigate(-1))
          }
        />
      }
    >
      <div className="flex flex-col gap-extra-large pt-medium pb-extra-large">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`환불 정보를 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}
        {resource.status === "ready" && (
          <>
            <RefundAccountCard
              account={resource.data.account}
              onEdit={() => void navigate(MY_REFUND_ACCOUNT_PATH)}
            />
            <section
              aria-label="진행 중인 환불"
              className="flex flex-col gap-medium"
            >
              <h2 className="typography-heading-bold m-0 flex gap-small px-inset-micro text-fg-neutral-default">
                진행 중 <span>{resource.data.refunds.length}</span>
              </h2>
              {resource.data.refunds.length === 0 ? (
                <EmptyText lines={["진행 중인 환불이 없어요"]} />
              ) : (
                <div className="flex flex-col gap-small">
                  {resource.data.refunds.map(({ match, requestedAt }) => (
                    <MatchCard
                      key={match.id}
                      dateLabel={formatMatchDateTime(match.startsAt)}
                      courtName={match.courtName}
                      details={matchConditionDetails(match)}
                      priceLabel={matchCardPrice(match)}
                      badges={
                        <AlertBadge>
                          {refundElapsedLabel(requestedAt)}
                        </AlertBadge>
                      }
                      to={myMatchDetailPath(match.id)}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </PageLayout>
  );
}
