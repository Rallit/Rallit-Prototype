import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { listMyMatchStatus } from "@/apis/matches";
import { listMyResultTasks } from "@/apis/matchResults";
import { NoticeCard } from "@/components/common/NoticeCard";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { TabLayout } from "@/components/common/TabLayout";
import { MyMatchCard } from "@/components/match/MyMatchCard";
import { ResultTaskCard } from "@/components/match/ResultTaskCard";
import { WaitingSummaryCard } from "@/components/match/WaitingSummaryCard";
import { Checkbox } from "@/design-system/Checkbox";
import { DaySelector } from "@/design-system/DaySelector";
import { FilterChip } from "@/design-system/FilterChip";
import {
  MATCH_WAITING_PATH,
  matchManagePath,
  matchProgressPath,
} from "@/features/match/paths";
import {
  formatMonthDayTitle,
  groupByDate,
  matchDates,
  matchListFilterOptions,
  resultTaskPath,
  upcomingMyMatches,
  waitingMatches,
  type MatchListFilter,
} from "@/features/match/status";
import { upcomingSeoulDays } from "@/features/player/format";
import { readSocialToast } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

const CALENDAR_DAYS = 14;

async function loadMatchStatus() {
  const [matches, resultTasks] = await Promise.all([
    listMyMatchStatus(),
    // 결과 할 일을 읽지 못해도 캘린더와 매치 목록은 보여 줍니다.
    listMyResultTasks().catch(() => []),
  ]);
  return { matches, resultTasks };
}

// 매치 현황 탭(MCH-01-01): 결과 카드, 참여 대기 요약, 2주 캘린더, [전체 | 매치 확정 | 모집중] 칩과 '호스트' 체크,
// 캘린더에서 고른 날부터의 내 매치(내가 연 매치와 참가 확정된 매치)를 날짜별로 보여 줍니다.
// 내가 연 매치는 신청자 관리로, 참가한 매치는 신청 현황으로 갑니다.
export default function MatchStatusPage() {
  const navigate = useNavigate();
  const location = useLocation();
  // 신청 취소·결과 입력 등에서 돌아올 때 경로 상태로 넘긴 토스트를 띄웁니다.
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
  const [hostOnly, setHostOnly] = useState(false);
  const [days] = useState(() => upcomingSeoulDays(CALENDAR_DAYS));
  const [selectedDate, setSelectedDate] = useState(() => days[0].id);

  const data = resource.status === "ready" ? resource.data : null;
  const waiting = data ? waitingMatches(data.matches) : [];
  const dates = data ? matchDates(data.matches) : new Set<string>();
  const list = data
    ? upcomingMyMatches(data.matches, filter, selectedDate, hostOnly)
    : [];
  const visibleMonth = days.find((day) => day.id === selectedDate) ?? days[0];

  return (
    <TabLayout title="매치 현황">
      <div className="flex flex-col gap-extra-large pt-inset-extra-large pb-inset-extra-large">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`매치 현황을 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}

        {data && (data.resultTasks.length > 0 || waiting.length > 0) && (
          <div className="flex flex-col gap-medium">
            {data.resultTasks.map((task) => (
              <ResultTaskCard
                key={`${task.task}-${task.matchId}`}
                task={task}
                onAction={() => void navigate(resultTaskPath(task))}
              />
            ))}
            {waiting.length > 0 && (
              <WaitingSummaryCard
                matches={waiting}
                allPath={MATCH_WAITING_PATH}
              />
            )}
          </div>
        )}

        {data && (
          <div className="flex flex-col gap-large">
            <DaySelector
              className="shadow-toast"
              monthLabel={`${visibleMonth.year}년 ${visibleMonth.month}월`}
              days={days.map((day) => ({
                id: day.id,
                day: day.day,
                weekday: day.weekday,
                today: day.today,
                hasEvent: dates.has(day.id),
                accessibleLabel: `${day.month}월 ${day.day}일 ${day.weekday}요일`,
              }))}
              selectedId={selectedDate}
              onSelect={setSelectedDate}
            />

            <div className="flex items-center justify-between gap-small">
              <div
                role="group"
                aria-label="매치 상태"
                className="flex gap-micro"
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
              <label className="typography-label-r-medium flex shrink-0 cursor-pointer items-center text-fg-neutral-secondary">
                <Checkbox
                  checked={hostOnly}
                  onChange={(event) => setHostOnly(event.target.checked)}
                />
                호스트
              </label>
            </div>

            {list.length === 0 ? (
              <NoticeCard
                title={
                  hostOnly ? "내가 연 매치가 없어요" : "예정된 매치가 없어요"
                }
                description="홈에서 매치를 찾아 신청하거나 직접 매치를 열어 보세요"
              />
            ) : (
              groupByDate(list).map((group) => (
                <section
                  key={group.date}
                  aria-label={formatMonthDayTitle(group.matches[0].startsAt)}
                  className="flex flex-col"
                >
                  <h2 className="typography-heading-bold m-0 py-inset-small text-fg-neutral-secondary">
                    {formatMonthDayTitle(group.matches[0].startsAt)}
                  </h2>
                  <div className="flex flex-col gap-small">
                    {group.matches.map((match) => (
                      <MyMatchCard
                        key={match.id}
                        match={match}
                        to={
                          match.isHost
                            ? matchManagePath(match.id)
                            : matchProgressPath(match.id)
                        }
                      />
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>
        )}
      </div>
      <PageToast toast={toast} onDismiss={() => setToast(null)} />
    </TabLayout>
  );
}
