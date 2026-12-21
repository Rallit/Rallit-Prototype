import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import forwardIcon from "../../assets/icons/forward-tertiary.svg";
import { listMatchPlayers } from "@/apis/matches";
import { peekMatchGames } from "@/apis/matchResults";
import type { MatchGames } from "@/apis/matchResults.types";
import type { MatchPlayer } from "@/apis/matches.types";
import { getMyMatchPoints, getMyPastMatch } from "@/apis/my";
import type { MatchHistoryItem, MyMatchPoints } from "@/apis/my.types";
import { MatchCard } from "@/components/common/MatchCard";
import { StatusMessage } from "@/components/common/StatusMessage";
import { SectionTitle } from "@/components/my/SectionTitle";
import { ActionButton } from "@/design-system/ActionButton";
import { Badge } from "@/design-system/Badge";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { Profile } from "@/design-system/Profile";
import {
  cancelReasonLabels,
  formatPoints,
  historyBadgeLabel,
  isWinningOutcome,
  matchCardDetails,
  matchCardPrice,
  pointOutcomeLabel,
} from "@/features/my/format";
import { MY_MATCHES_PATH } from "@/features/my/paths";
import {
  matchDetailPath,
  matchManagePath,
  resultInputPath,
} from "@/features/match/paths";
import { confirmCountdown } from "@/features/match-result/format";
import { playerRecords, recordMode } from "@/features/match-result/record";
import { formatMatchDateTime, matchTypeLabels } from "@/features/player/format";
import { playerProfilePath } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

async function loadPastMatch(matchId: string, userId: string) {
  const [match, points, result, players] = await Promise.all([
    getMyPastMatch(matchId, userId),
    getMyMatchPoints(matchId, userId),
    // 결과를 읽지 못해도 나머지 정보는 보여 주고, 결과 칸에만 실패를 알립니다.
    peekMatchGames(matchId).then(
      (data) => ({ data, failed: false }),
      () => ({ data: null, failed: true }),
    ),
    listMatchPlayers(matchId),
  ]);
  return {
    match,
    points,
    result,
    players: players.filter((player) => player.userId !== userId),
  };
}

// MY-02-02 지난 매치 상세(3158:24977). Figma 프레임이 비어 있어
// 매치 상세(HOME-02-01)와 결과 화면(MCH-05)의 모양을 빌려 결과, 함께한 사람, 매치 정보 순서로 보여 줍니다.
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
  const data = resource.status === "ready" ? resource.data : null;

  return (
    <PageLayout
      background="weak"
      header={
        <Header
          variant="subpage"
          title="지난 매치"
          onBack={() =>
            void (location.key === "default"
              ? navigate(MY_MATCHES_PATH)
              : navigate(-1))
          }
        />
      }
    >
      <div className="flex flex-col gap-medium pt-large pb-extra-large">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`매치를 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}
        {data && !data.match && (
          <StatusMessage kind="error" message="매치를 찾지 못했어요." />
        )}
        {data?.match && (
          <>
            <ResultCard
              userId={userId}
              match={data.match}
              points={data.points}
              result={data.result.data}
              resultFailed={data.result.failed}
            />
            {data.match.historyState !== "CANCELED" &&
              data.players.length > 0 && <PlayersCard players={data.players} />}
            <section
              aria-label="매치 정보"
              className="flex flex-col gap-medium rounded-lg bg-neutral-default p-inset-large"
            >
              <SectionTitle
                title="매치 정보"
                to={
                  data.match.historyState === "ONGOING" && data.match.isHost
                    ? matchManagePath(data.match.id)
                    : matchDetailPath(data.match.id)
                }
              />
              <MatchCard
                dateLabel={formatMatchDateTime(data.match.startsAt)}
                courtName={data.match.courtName}
                details={matchCardDetails(data.match)}
                priceLabel={matchCardPrice(data.match)}
              />
            </section>
          </>
        )}
      </div>
    </PageLayout>
  );
}

type ResultCardProps = {
  userId: string;
  match: MatchHistoryItem;
  points: MyMatchPoints | null;
  result: MatchGames | null;
  /** 결과를 읽지 못했는지. 이때는 결과 버튼을 숨깁니다. */
  resultFailed: boolean;
};

/** 내 게임 기록 한 줄: "게임 2승 1패", 기권·노쇼면 덧붙입니다. 기록이 없으면 null */
function myGameLine(result: MatchGames, userId: string) {
  const me = playerRecords(result).find((player) => player.userId === userId);
  if (!me) return null;
  const played = me.wins + me.losses > 0;
  if (!played && !me.forfeit) return null;
  const forfeit = me.forfeit ? (played ? " (기권)" : "노쇼") : "";
  return played ? `게임 ${me.wins}승 ${me.losses}패${forfeit}` : forfeit;
}

/** 결과 상태 글자: 확정, 확정 중, "52시간 36분 후 확정돼요" */
function resultStateLabel(result: MatchGames, now: number) {
  const mode = recordMode(result, now);
  if (mode.kind === "read-only") {
    if (mode.reason === "confirming") return "확정 중";
    return "확정";
  }
  if (mode.kind === "editable") return confirmCountdown(result.deadline, now);
  return null;
}

function noPointsMessage(
  match: MatchHistoryItem,
  resultFailed: boolean,
  hasRecord: boolean,
  confirmed: boolean,
) {
  if (resultFailed)
    return "결과를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.";
  if (match.matchType === "RALLY") return "함께 친 매치예요";
  if (!hasRecord) return "아직 결과가 기록되지 않았어요";
  if (match.matchType !== "RANKING") return "함께 친 매치예요";
  return confirmed
    ? "포인트가 아직 반영되지 않았어요"
    : "결과가 확정되면 포인트가 반영돼요";
}

function ResultCard({
  userId,
  match,
  points,
  result,
  resultFailed,
}: ResultCardProps) {
  const navigate = useNavigate();
  const [now] = useState(() => Date.now());
  const canceled = match.historyState === "CANCELED";
  // 정식으로 취소되지 않았지만 확정 2명 미만으로 끝나 열리지 않은 매치
  const unformed = canceled && match.matchState !== "CANCELED";
  const mode = result ? recordMode(result, now) : null;
  const hasRecord =
    result !== null &&
    (result.games.length > 0 || result.forfeitIds.length > 0);
  const gameLine = result ? myGameLine(result, userId) : null;
  const stateLabel = result && hasRecord ? resultStateLabel(result, now) : null;
  const editable = mode?.kind === "editable";

  return (
    <section
      aria-label="내 결과"
      className="flex flex-col gap-large rounded-lg bg-neutral-default p-inset-large"
    >
      <div className="flex flex-col gap-small">
        <div className="flex items-center gap-micro">
          <Badge variant={canceled ? "neutral" : "brand"}>
            {historyBadgeLabel(match)}
          </Badge>
          <Badge variant="neutral">{matchTypeLabels[match.matchType]}</Badge>
        </div>
        <div className="flex flex-col">
          <strong className="typography-headline-bold text-fg-neutral-default">
            {formatMatchDateTime(match.startsAt)}
          </strong>
          <span className="typography-label-r-medium text-fg-neutral-secondary">
            {match.courtName}
          </span>
        </div>
      </div>

      {canceled ? (
        <p className="typography-body-regular m-0 rounded-md bg-neutral-weak p-inset-medium text-fg-neutral-secondary">
          {unformed
            ? "함께할 사람이 모이지 않아 열리지 않은 매치예요"
            : "취소된 매치예요"}
          {match.cancelReason && (
            <span className="block typography-label-r-regular text-fg-neutral-tertiary">
              취소 사유: {cancelReasonLabels[match.cancelReason]}
              {match.cancelReasonDetail ? ` (${match.cancelReasonDetail})` : ""}
            </span>
          )}
        </p>
      ) : (
        <div className="flex flex-col gap-medium rounded-md bg-neutral-weak p-inset-medium">
          {points ? (
            <div className="flex items-end justify-between gap-medium">
              <div className="flex flex-col">
                <span className="typography-caption-r-medium text-fg-neutral-tertiary">
                  내 결과
                </span>
                <span
                  className={`typography-title-bold ${isWinningOutcome(points) ? "text-fg-accent-default" : "text-fg-neutral-default"}`}
                >
                  {pointOutcomeLabel(points)}
                </span>
              </div>
              {(points.outcome !== "PARTICIPATION" || points.points !== 0) && (
                <span className="typography-headline-bold text-fg-neutral-secondary">
                  {formatPoints(points.points)}
                </span>
              )}
            </div>
          ) : (
            <p className="typography-body-regular m-0 text-fg-neutral-secondary">
              {noPointsMessage(
                match,
                resultFailed,
                hasRecord,
                Boolean(result?.confirmedAt),
              )}
            </p>
          )}
          {(gameLine || stateLabel) && (
            <div className="flex items-center justify-between gap-medium">
              <span className="typography-label-r-regular text-fg-neutral-secondary">
                {gameLine}
              </span>
              {stateLabel && (
                <span className="typography-label-r-medium text-fg-neutral-tertiary">
                  {stateLabel}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {!canceled && editable && !hasRecord && (
        <ActionButton
          size="M"
          fullWidth
          onClick={() => void navigate(resultInputPath(match.id))}
        >
          결과 기록하기
        </ActionButton>
      )}
      {!canceled && hasRecord && mode?.kind !== "blocked" && (
        <ActionButton
          variant="tertiary"
          size="S"
          fullWidth
          onClick={() => void navigate(resultInputPath(match.id))}
        >
          {editable ? "결과 확인하기" : "결과 보기"}
        </ActionButton>
      )}
    </section>
  );
}

function PlayersCard({ players }: { players: MatchPlayer[] }) {
  const title = "함께한 사람";
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-small rounded-lg bg-neutral-default p-inset-large"
    >
      <SectionTitle title={title} count={players.length} />
      <ul className="m-0 flex list-none flex-col p-0">
        {players.map((player) => (
          <li key={player.userId}>
            <Link
              to={playerProfilePath(player.userId)}
              className="flex min-h-12 items-center justify-between gap-medium py-inset-small no-underline"
            >
              <span className="flex min-w-0 items-center gap-medium">
                <Profile size="S" alt="" />
                <span className="typography-body-medium truncate text-fg-neutral-default">
                  {player.nickname}
                </span>
              </span>
              <img src={forwardIcon} alt="" className="block size-5 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
