import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { listMyMatches } from "@/apis/matches";
import { listMyResultTasks } from "@/apis/matchResults";
import { NoticeCard } from "@/components/common/NoticeCard";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { TabLayout } from "@/components/common/TabLayout";
import { MyMatchCard } from "@/components/match/MyMatchCard";
import { ResultTaskCard } from "@/components/match/ResultTaskCard";
import { WaitingSummaryCard } from "@/components/match/WaitingSummaryCard";
import { DaySelector } from "@/design-system/DaySelector";
import { FilterChip } from "@/design-system/FilterChip";
import { MATCH_WAITING_PATH } from "@/features/match/paths";
import {
  groupByDate,
  matchDates,
  matchListFilterOptions,
  resultTaskPath,
  upcomingMyMatches,
  waitingMatches,
  type MatchListFilter,
} from "@/features/match/status";
import { formatDateLabel, upcomingSeoulDays } from "@/features/player/format";
import { readSocialToast } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

const CALENDAR_DAYS = 14;

async function loadMatchStatus() {
  const [matches, resultTasks] = await Promise.all([
    listMyMatches(),
    listMyResultTasks(),
  ]);
  return { matches, resultTasks };
}

// 매치 현황 탭: 결과 입력 필요 카드, 참여 대기 요약, [전체 | 모집중 | 매치 확정] 칩, 2주 캘린더, 날짜별 매치.
// 내 신청 상태(참여 대기)와 매치 상태(모집중·매치 확정)를 나눠 보여 줍니다.
export default function MatchStatusPage() {
  const navigate = useNavigate();
  const location = useLocation();
  // 결과 입력·이의 제기·수정 요청 응답에서 돌아올 때 경로 상태로 넘긴 토스트를 띄웁니다.
  const [toast, setToast] = useState<PageToastState>(() =>
    readSocialToast(location.state),
  );
  const hasRouteToast = readSocialToast(location.state) !== null;

  useEffect(() => {
    // 새로고침이나 뒤로 가기로 같은 토스트가 다시 뜨지 않게 경로 상태를 비웁니다.
    if (hasRouteToast) void navigate(".", { replace: true, state: null });
  }, [hasRouteToast, navigate]);
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(userId || null, loadMatchStatus);
  const [filter, setFilter] = useState<MatchListFilter>("ALL");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [days] = useState(() => upcomingSeoulDays(CALENDAR_DAYS));

  const data = resource.status === "ready" ? resource.data : null;
  const waiting = data ? waitingMatches(data.matches) : [];
  const dates = data ? matchDates(data.matches) : new Set<string>();
  const list = data
    ? upcomingMyMatches(data.matches, filter, selectedDate)
    : [];
  const visibleMonth = days.find((day) => day.id === selectedDate) ?? days[0];

  return (
    <TabLayout title="매치 현황">
      <div className="flex flex-col gap-inset-extra-large pt-inset-small pb-inset-extra-large">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`매치 현황을 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}

        {data && (
          <>
            {data.resultTasks.map((task) => (
              <ResultTaskCard
                key={`${task.task}-${task.matchId}`}
                task={task}
                onAction={() => void navigate(resultTaskPath(task))}
              />
            ))}

            <WaitingSummaryCard
              matches={waiting}
              allPath={MATCH_WAITING_PATH}
            />

            <section className="flex flex-col gap-medium">
              <div
                role="group"
                aria-label="매치 상태"
                className="flex gap-small"
              >
                {matchListFilterOptions.map((option) => (
                  <FilterChip
                    key={option.value}
                    label={option.label}
                    selected={filter === option.value}
                    onClick={() => setFilter(option.value)}
                  />
                ))}
              </div>

              <DaySelector
                monthLabel={`${visibleMonth.year}년 ${visibleMonth.month}월`}
                days={days.map((day) => ({
                  id: day.id,
                  day: day.day,
                  weekday: day.weekday,
                  today: day.today,
                  hasEvent: dates.has(day.id),
                  accessibleLabel: `${day.month}월 ${day.day}일 ${day.weekday}요일`,
                }))}
                selectedId={selectedDate ?? undefined}
                onSelect={(date) =>
                  setSelectedDate((current) => (current === date ? null : date))
                }
              />
              {selectedDate && (
                <p className="typography-caption-r-regular m-0 text-fg-neutral-tertiary">
                  고른 날짜를 다시 누르면 2주 동안의 매치를 모두 볼 수 있어요
                </p>
              )}

              {list.length === 0 ? (
                <NoticeCard
                  title={
                    selectedDate
                      ? "이날은 내 매치가 없어요"
                      : "앞으로 2주 동안 내 매치가 없어요"
                  }
                  description="플레이어 탭에서 경기를 제안하거나 받은 제안을 수락해 보세요"
                />
              ) : (
                groupByDate(list).map((group) => (
                  <div key={group.date} className="flex flex-col gap-small">
                    {!selectedDate && (
                      <h3 className="typography-label-r-bold m-0 mt-inset-small text-fg-neutral-secondary">
                        {formatDateLabel(group.matches[0].startsAt)}
                      </h3>
                    )}
                    {group.matches.map((match) => (
                      <MyMatchCard key={match.id} match={match} />
                    ))}
                  </div>
                ))
              )}
            </section>
          </>
        )}
      </div>
      <PageToast toast={toast} onDismiss={() => setToast(null)} />
    </TabLayout>
  );
}
