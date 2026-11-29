import type {
  PlayerRankingPeriod,
  PlayerRankingRow,
  RankingChange,
} from "@/apis/rankings.types";

// 플레이어 탭 랭킹: Supabase가 없을 때 순위표가 한 번 그려질 정도의 최소 목 데이터입니다.
// 풍성한 데이터는 Supabase DB의 시드(scripts/seed/player_tab_seed.sql)에 있습니다.

type MockRankingPlayer = Pick<
  PlayerRankingRow,
  "userId" | "nickname" | "ntrp" | "points" | "wins" | "losses" | "matches"
> & { rankChange: number | null };

const weekPlayers: MockRankingPlayer[] = [
  {
    userId: "mock-player-5",
    nickname: "하린",
    ntrp: "3.5",
    points: 16,
    wins: 4,
    losses: 1,
    matches: 5,
    rankChange: 1,
  },
  {
    userId: "mock-player-1",
    nickname: "민준",
    ntrp: "3.0",
    points: 13,
    wins: 4,
    losses: 1,
    matches: 5,
    rankChange: -1,
  },
  {
    userId: "mock-player-2",
    nickname: "지우",
    ntrp: "3.0",
    points: 10,
    wins: 3,
    losses: 0,
    matches: 3,
    rankChange: 2,
  },
  {
    userId: "mock-user",
    nickname: "테니스곰123",
    ntrp: "3.0",
    points: 7,
    wins: 2,
    losses: 1,
    matches: 3,
    rankChange: 3,
  },
  {
    userId: "mock-player-3",
    nickname: "서아",
    ntrp: "2.5",
    points: 6,
    wins: 1,
    losses: 3,
    matches: 4,
    rankChange: null,
  },
];

function periodBounds(period: PlayerRankingPeriod, offset: number) {
  // 목 데이터는 브라우저 시간 기준으로 대략 계산합니다. 실제 계산은 DB가 서울 시간으로 합니다.
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (period === "WEEK") {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + offset * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return { start, end };
  }
  start.setDate(1);
  start.setMonth(start.getMonth() + offset);
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);
  return { start, end };
}

export function mockPlayerRanking(
  period: PlayerRankingPeriod,
  offset: number,
): PlayerRankingRow[] {
  const { start, end } = periodBounds(period, offset);
  const scale = period === "MONTH" ? 3 : 1;
  const byParticipation = [...weekPlayers].sort(
    (a, b) => b.matches - a.matches || b.points - a.points,
  );
  return weekPlayers.map((player, index) => ({
    ...player,
    tennisStartedOn: null,
    points: player.points * scale,
    wins: player.wins * scale,
    losses: player.losses * scale,
    matches: player.matches * scale,
    pointsRank: index + 1,
    participationRank: byParticipation.indexOf(player) + 1,
    isMe: player.userId === "mock-user",
    periodStart: start.toISOString(),
    periodEnd: end.toISOString(),
  }));
}

export function mockRankingChange(matchId: string): RankingChange {
  const { start, end } = periodBounds("WEEK", 0);
  return {
    matchId,
    outcome: "WIN",
    basePoints: 3,
    upsetBonus: 1,
    points: 4,
    capped: false,
    bonusBasis: "RANK",
    opponentRankAtMatch: 9,
    opponentNtrpAtMatch: 3,
    opponentNicknames: ["지우"],
    myGames: [6],
    opponentGames: [4],
    periodStart: start.toISOString(),
    periodEnd: end.toISOString(),
    pointsBefore: 3,
    pointsAfter: 7,
    rankBefore: 15,
    rankAfter: 12,
    matchesInPeriod: 3,
  };
}
