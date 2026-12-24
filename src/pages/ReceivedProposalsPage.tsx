import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { listMyProposals, undoRejectProposal } from "@/apis/proposals";
import { RPC_ERROR, hasRpcErrorCode } from "@/apis/rpcErrors";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { SnackBar } from "@/components/common/SnackBar";
import { StatusMessage } from "@/components/common/StatusMessage";
import { ReceivedProposalCard } from "@/components/player/ReceivedProposalCard";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { errorMessage } from "@/features/player/format";
import {
  PLAYER_SOCIAL_PATH,
  receivedProposalPath,
} from "@/features/player/paths";
import { proposalsOf } from "@/features/social/format";
import {
  ownBackTarget,
  readRejectedProposal,
  type BackTarget,
  type RejectedProposalState,
} from "@/features/social/navigation";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

/** 남은 시간 표시를 새로 고치는 간격 */
const TICK_MS = 30_000;

// 받은 제안 전체보기 (PLY-01-03)
// 응답 대기 중인 제안을 남은 시간이 짧은 순으로 위에, 끝난 제안(수락, 거절, 기한 만료, 취소)을 회색으로
// 최근에 끝난 순으로 아래에 보여 줍니다. 카드를 누르면 받은 제안 상세로 갑니다.
// 상세에서 거절하고 돌아오면 "매치 제안을 거절했어요" 스낵바(PLY-03-02)를 띄우고,
// [취소]를 누르면 거절을 되돌려 카드를 다시 보여 줍니다. 스낵바는 X를 눌러야 닫힙니다.
export default function ReceivedProposalsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(userId || null, listMyProposals);
  const [now, setNow] = useState(() => Date.now());
  const [rejected, setRejected] = useState<RejectedProposalState | null>(() =>
    readRejectedProposal(location.state),
  );
  const [undoing, setUndoing] = useState(false);
  const [toast, setToast] = useState<PageToastState>(null);
  // 상세에서 거절하고 이 화면으로 바뀌어 왔으면 뒤로 가기가 그만큼 더 돌아갑니다.
  const [back] = useState<BackTarget>(() =>
    ownBackTarget(location.state, location.key === "default"),
  );
  const hasRouteState = readRejectedProposal(location.state) !== null;

  useEffect(() => {
    // 새로고침이나 뒤로 가기로 같은 스낵바가 다시 뜨지 않게 거절한 제안만 경로 상태에서 지웁니다.
    if (hasRouteState) void navigate(".", { replace: true, state: { back } });
  }, [hasRouteState, navigate, back]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  async function undoReject() {
    if (!rejected || undoing) return;
    setUndoing(true);
    try {
      await undoRejectProposal(rejected.rejectedProposalId);
      setRejected(null);
      setNow(Date.now());
      reload();
    } catch (error) {
      setRejected(null);
      setToast({ message: undoErrorMessage(error), error: true });
    } finally {
      setUndoing(false);
    }
  }

  const proposals =
    resource.status === "ready"
      ? proposalsOf(resource.data, "RECEIVED", now)
      : [];

  return (
    <PageLayout
      background="weak"
      header={
        <Header
          variant="subpage"
          title="받은 제안"
          onBack={() =>
            back === "home"
              ? void navigate(PLAYER_SOCIAL_PATH, { replace: true })
              : void navigate(-back)
          }
        />
      }
    >
      <div className="flex flex-col gap-medium pt-inset-large pb-[120px]">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`받은 제안을 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}
        {resource.status === "ready" && (
          <>
            <p className="typography-label-r-regular m-0 flex gap-micro text-fg-neutral-tertiary">
              <span>전체</span>
              <span>{proposals.length}건</span>
            </p>
            {proposals.length === 0 ? (
              <p className="typography-body-regular m-0 rounded-lg bg-neutral-default px-inset-large py-inset-extra-large text-center break-keep text-fg-neutral-tertiary">
                받은 제안이 없어요
              </p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-small p-0">
                {proposals.map((proposal) => (
                  <li key={proposal.id}>
                    <ReceivedProposalCard
                      proposal={proposal}
                      to={receivedProposalPath(proposal.id)}
                      linkState={{ parentBack: back }}
                      now={now}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
      <SnackBar
        bottom="page"
        snackBar={
          rejected
            ? {
                message: "매치 제안을 거절했어요",
                actionLabel: "취소",
                onAction: () => void undoReject(),
              }
            : null
        }
        onClose={() => setRejected(null)}
      />
      <PageToast bottom="page" toast={toast} onDismiss={() => setToast(null)} />
    </PageLayout>
  );
}

/** 거절 되돌리기 오류를 사람이 읽는 문구로 바꿉니다. */
function undoErrorMessage(error: unknown) {
  if (hasRpcErrorCode(error, RPC_ERROR.DEADLINE_PASSED)) {
    return "응답 기한이 지나 거절을 취소할 수 없어요";
  }
  if (hasRpcErrorCode(error, RPC_ERROR.DUPLICATE)) {
    return "같은 플레이어의 새 제안이 와 있어 거절을 취소할 수 없어요";
  }
  return `거절을 취소하지 못했어요. ${errorMessage(error)}`;
}
