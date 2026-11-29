import { useNavigate, useParams } from "react-router";
import closeIcon from "../../assets/icons/close.svg";
import { getPlayerProfile } from "@/apis/players";
import { getPlayerRanking, getRankingChange } from "@/apis/rankings";
import { InfoLine } from "@/components/common/InfoLine";
import { StatusMessage } from "@/components/common/StatusMessage";
import { RankingChangeCard } from "@/components/match/RankingChangeCard";
import { PlayerCard } from "@/components/player/PlayerCard";
import { BottomCTA } from "@/design-system/BottomCTA";
import { IconButton } from "@/design-system/IconButton";
import { PageLayout } from "@/design-system/PageLayout";
import {
  isCurrentPeriod,
  outcomeLabels,
  scoreText,
  similarRankPlayers,
} from "@/features/match/result";
import { formatCareer, formatNtrp } from "@/features/player/format";
import {
  MATCH_STATUS_PATH,
  PLAYER_RANKING_PATH,
  playerProfilePath,
  proposeEntry,
} from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

async function loadRankingChange(matchId: string, userId: string) {
  const [change, ranking, me] = await Promise.all([
    getRankingChange(matchId),
    getPlayerRanking("WEEK"),
    getPlayerProfile(userId),
  ]);
  return { change, ranking, me };
}

// 랭킹 변화: 결과가 반영된 뒤의 포인트(+변화)와 그 주 순위 변화(이전 → 이후), 포인트 내역,
// 순위가 비슷한 플레이어 2명([경기 제안]은 랭킹 매치 제안), [랭킹 보기]. 닫으면 매치 현황으로 갑니다.
export default function RankingChangePage() {
  const navigate = useNavigate();
  const { matchId = "" } = useParams();
  const { authState } = useAuthContext();
  const user = authState.status === "authenticated" ? authState.user : null;
  const userId = user?.id ?? "";
  const [resource, reload] = useAsyncResource(
    matchId && userId ? `${matchId}:${userId}` : null,
    () => loadRankingChange(matchId, userId),
  );

  const data = resource.status === "ready" ? resource.data : null;
  const change = data?.change ?? null;
  const currentPeriod = change
    ? isCurrentPeriod(change.periodStart, change.periodEnd)
    : false;
  const similar =
    data && currentPeriod ? similarRankPlayers(data.ranking) : null;
  const opponents = change?.opponentNicknames.join("·") ?? "";
  const myName =
    change && change.opponentNicknames.length > 1
      ? `${user?.nickname ?? "나"} 팀`
      : (user?.nickname ?? "나");

  return (
    <PageLayout
      header={
        <div className="box-border flex h-14 items-center justify-end px-inset-large">
          <IconButton
            aria-label="닫기"
            icon={closeIcon}
            onClick={() => void navigate(MATCH_STATUS_PATH, { replace: true })}
            className="-mr-2.5"
          />
        </div>
      }
      footer={
        <div className="py-inset-medium">
          <BottomCTA
            primaryAction={{
              children: "랭킹 보기",
              onClick: () => void navigate(PLAYER_RANKING_PATH),
            }}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-extra-large pt-inset-small pb-inset-extra-large">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`랭킹 변화를 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}

        {change && (
          <>
            <header className="flex flex-col items-center gap-small text-center">
              <h1 className="typography-title-bold m-0 text-fg-neutral-default">
                경기 결과가 반영됐어요
              </h1>
              <InfoLine
                tone="tertiary"
                className="typography-label-r-regular"
                items={[
                  `${myName} vs ${opponents}`,
                  change.myGames && change.opponentGames
                    ? `${scoreText(change.myGames, change.opponentGames)} ${outcomeLabels[change.outcome]}`
                    : outcomeLabels[change.outcome],
                ]}
              />
            </header>

            <RankingChangeCard change={change} currentPeriod={currentPeriod} />

            {similar && similar.players.length > 0 && data && (
              <section className="flex flex-col gap-medium">
                <div className="flex flex-col gap-unit-4">
                  <h2 className="typography-headline-bold m-0 text-fg-neutral-default">
                    순위가 비슷한 플레이어
                  </h2>
                  <p className="typography-label-r-regular m-0 text-fg-neutral-tertiary">
                    {similar.nextRank
                      ? `한 번 더 이기면 ${similar.nextRank}위로 올라갈 수 있어요`
                      : "비슷한 순위의 플레이어와 한 번 더 겨뤄 보세요"}
                  </p>
                </div>
                <ul className="m-0 grid list-none grid-cols-2 gap-medium p-0">
                  {similar.players.map((player) => (
                    <li key={player.userId} className="flex">
                      <PlayerCard
                        nickname={player.nickname}
                        badge={`${player.pointsRank}위`}
                        career={formatCareer(player.tennisStartedOn)}
                        ntrp={formatNtrp(player.ntrp)}
                        onOpen={() =>
                          void navigate(playerProfilePath(player.userId))
                        }
                        onPropose={() => {
                          const { to, state } = proposeEntry(
                            data.me?.profileCompleted ?? false,
                            player.userId,
                            { ranking: true },
                          );
                          void navigate(to, { state });
                        }}
                        className="flex-1"
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </PageLayout>
  );
}
