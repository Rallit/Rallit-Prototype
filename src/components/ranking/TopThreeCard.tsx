import type { PlayerRankingRow } from "@/apis/rankings.types";
import { Profile } from "@/design-system/Profile";
import { podiumRows } from "@/features/ranking/period";

type TopThreeCardProps = {
  /** 이번 주 순위표 */
  rows: PlayerRankingRow[];
  /** 이번 주가 끝나는 날까지. 예: "D-3" */
  ddayLabel: string;
  onOpenPlayer: (userId: string) => void;
};

// 시상대 기둥: 왼쪽부터 2위, 1위, 3위 (PLY-05-01 4182:40985)
const places = [
  { place: 2, badge: "2nd", height: "h-[140px]" },
  { place: 1, badge: "1st", height: "h-[170px]" },
  { place: 3, badge: "3rd", height: "h-[124px]" },
];

// 랭킹 카드 1: 이번 주 TOP 3 (PLY-05-01 4182:40980, 비었을 때 4182:41265)
export function TopThreeCard({
  rows,
  ddayLabel,
  onOpenPlayer,
}: TopThreeCardProps) {
  const podium = podiumRows(rows);
  const empty = rows.length === 0;

  return (
    <section
      aria-label="이번 주 TOP 3"
      className="relative h-[230px] overflow-hidden rounded-lg bg-linear-to-b from-secondary-default to-secondary-inverse shadow-toast"
    >
      {empty ? (
        <p className="typography-headline-bold absolute top-unit-16 left-unit-16 m-0 text-fg-neutral-inverse">
          아직 랭킹에 참여한 플레이어가 없어요
        </p>
      ) : (
        <>
          <p className="typography-caption-r-regular absolute top-unit-16 left-unit-16 m-0 text-fg-neutral-inverse">
            Weekly Ranking
          </p>
          <p className="typography-caption-r-regular absolute top-unit-16 right-unit-16 m-0 text-right text-fg-neutral-inverse">
            시즌 종료까지 {ddayLabel}
          </p>
          <h2 className="typography-headline-bold absolute top-[34px] left-unit-16 m-0 text-fg-neutral-inverse">
            이번주 TOP 3
          </h2>
        </>
      )}

      <ol className="absolute bottom-0 left-1/2 m-0 flex h-[170px] -translate-x-1/2 list-none items-end gap-unit-16 p-0">
        {places.map(({ place, badge, height }, index) => {
          const row = podium[index];
          const column = (
            <>
              {/* 아직 주인이 없는 자리는 흰 빈 원입니다(PLY-05-04 4182:41272). */}
              <Profile
                size="M"
                className={row ? undefined : "bg-neutral-default!"}
              />
              <span className="typography-caption-r-bold absolute top-[51px] left-1/2 -translate-x-1/2 rounded-pill bg-primary-default px-inset-small py-inset-micro text-fg-neutral-default">
                {badge}
              </span>
              {row && (
                <>
                  <span className="typography-label-r-bold absolute top-[81px] left-1/2 w-[84px] -translate-x-1/2 truncate text-center text-fg-neutral-default">
                    {row.nickname}
                  </span>
                  <span className="typography-caption-r-bold absolute top-[101px] left-1/2 -translate-x-1/2 text-center text-fg-accent-default">
                    {row.points > 0 ? "+" : ""}
                    {row.points}P
                  </span>
                </>
              )}
            </>
          );
          const columnStyle = `relative box-border flex w-[68px] shrink-0 justify-center rounded-t-pill bg-linear-to-b from-neutral-default to-neutral-default/15 p-inset-micro ${height}`;

          return (
            <li key={place} className="flex">
              {row ? (
                <button
                  type="button"
                  onClick={() => onOpenPlayer(row.userId)}
                  aria-label={`${place}위 ${row.nickname} ${row.points}포인트, 프로필 보기`}
                  className={`${columnStyle} cursor-pointer appearance-none border-0 bg-transparent`}
                >
                  {column}
                </button>
              ) : (
                <div className={columnStyle}>
                  {column}
                  <span className="sr-only">{place}위 비어 있음</span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
