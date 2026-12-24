import { useState } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router";
import { getMatchGames } from "@/apis/matchResults";
import type { MatchGames } from "@/apis/matchResults.types";
import { getMyPastMatch } from "@/apis/my";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { MatchResultBody } from "@/components/match-result/MatchResultBody";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import {
  matchManagePath,
  matchProgressPath,
  resultInputPath,
} from "@/features/match/paths";
import { RESULT_CONTACT_MESSAGE } from "@/features/match-result/format";
import { recordMode, type RecordMode } from "@/features/match-result/record";
import { MY_MATCHES_PATH } from "@/features/my/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

type Loaded =
  | { kind: "result"; data: MatchGames; mode: RecordMode }
  /** 이 화면이 아닌 곳에서 봐야 하는 매치 */
  | { kind: "moved"; to: string }
  | { kind: "not-found" };

/**
 * 지난 매치에서 누른 매치를 어디서 볼지 정합니다.
 * - 취소됐거나 아직 끝나지 않은 매치: 호스트는 매치 관리(MCH-02), 참가자는 현황(MCH-04-05)
 * - 끝나고 72시간이 안 지난 매치: 결과 기록(MCH-05-01)
 * - 확정된 매치, 랠리 매치, 열리지 않은 매치(확정 2명 미만): 이 화면
 */
async function loadPastMatch(matchId: string, userId: string): Promise<Loaded> {
  const [match, result] = await Promise.all([
    getMyPastMatch(matchId, userId),
    // 취소된 매치 등은 결과를 볼 수 없어도 옮겨 가야 하므로, 오류는 결과가 필요할 때 던집니다.
    getMatchGames(matchId).then(
      (data) => ({ data }),
      (error: unknown) => ({ error }),
    ),
  ]);
  if (!match) return { kind: "not-found" };
  if (match.matchState !== "FINISHED") {
    const to = match.isHost ? matchManagePath : matchProgressPath;
    return { kind: "moved", to: to(matchId) };
  }
  if ("error" in result) throw result.error;

  const mode = recordMode(result.data, Date.now());
  const recording =
    mode.kind === "editable" ||
    (mode.kind === "read-only" && mode.reason === "confirming");
  if (recording) return { kind: "moved", to: resultInputPath(matchId) };
  return { kind: "result", data: result.data, mode };
}

// MCH-05-05 매치 결과(4476:36467). 마이 > 지난 매치에서 들어옵니다.
export default function PastMatchDetailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { matchId = "" } = useParams();
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(
    matchId && userId ? `${matchId}:${userId}` : null,
    () => loadPastMatch(matchId, userId),
  );
  const [toast, setToast] = useState<PageToastState>(null);
  const loaded = resource.status === "ready" ? resource.data : null;

  if (loaded?.kind === "moved") return <Navigate to={loaded.to} replace />;

  return (
    <PageLayout
      header={
        <Header
          variant="subpage"
          title="매치 결과"
          onBack={() =>
            void (location.key === "default"
              ? navigate(MY_MATCHES_PATH)
              : navigate(-1))
          }
        />
      }
    >
      <div className="flex flex-col gap-extra-large pt-unit-20 pb-extra-large">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`결과를 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}
        {loaded?.kind === "not-found" && (
          <StatusMessage kind="error" message="매치를 찾지 못했어요." />
        )}
        {loaded?.kind === "result" && (
          <MatchResultBody
            data={loaded.data}
            mode={loaded.mode}
            onContact={() => setToast({ message: RESULT_CONTACT_MESSAGE })}
          />
        )}
      </div>
      <PageToast toast={toast} onDismiss={() => setToast(null)} bottom="page" />
    </PageLayout>
  );
}
