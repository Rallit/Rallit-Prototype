import { useLocation, useNavigate, useSearchParams } from "react-router";
import { listMyMatchHistory } from "@/apis/my";
import type { MatchHistoryItem } from "@/apis/my.types";
import { MatchCard } from "@/components/common/MatchCard";
import { StatusMessage } from "@/components/common/StatusMessage";
import { EmptyText } from "@/components/my/EmptyText";
import { Badge } from "@/design-system/Badge";
import { FilterChip } from "@/design-system/FilterChip";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { matchConditionDetails } from "@/features/home/labels";
import { historyBadgeLabel, matchCardPrice } from "@/features/my/format";
import {
  filterHistory,
  historyFilterOptions,
  historyItemPath,
  parseHistoryFilter,
  type HistoryFilter,
} from "@/features/my/history";
import { MY_PATH } from "@/features/player/paths";
import { formatMatchDateTime } from "@/features/player/format";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

const emptyLines: Record<HistoryFilter, string[]> = {
  all: ["아직 참여한 매치가 없어요", "랠릿에서 딱 맞는 매치를 찾아보세요!"],
  finished: ["아직 끝난 매치가 없어요"],
  canceled: ["취소된 매치가 없어요"],
  host: ["코트를 예약했다면, 직접 매치를 열어", "호스트가 되어보세요"],
};

function badgeVariant(match: MatchHistoryItem) {
  return match.historyState === "CANCELED" ? "neutral" : "brand";
}

// MY-01-05 지난 매치(3285:35587).
// 내가 참여했거나 연 매치를 최근 것부터 보여 줍니다. 필터는 주소의 ?filter=로 남겨 뒤로 가기에도 유지됩니다.
export default function PastMatchesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = parseHistoryFilter(searchParams.get("filter"));
  const { authState } = useAuthContext();
  const userId =
    authState.status === "authenticated" ? authState.user.id : null;
  const [resource, reload] = useAsyncResource(userId, listMyMatchHistory);

  const matches =
    resource.status === "ready" ? filterHistory(resource.data, filter) : [];
  const filterLabel =
    historyFilterOptions.find((option) => option.value === filter)?.label ??
    "전체";

  function selectFilter(next: HistoryFilter) {
    setSearchParams(next === "all" ? {} : { filter: next }, { replace: true });
  }

  return (
    <PageLayout
      background="weak"
      header={
        <div className="bg-neutral-default">
          <Header
            variant="subpage"
            title="지난 매치"
            onBack={() =>
              void (location.key === "default"
                ? navigate(MY_PATH)
                : navigate(-1))
            }
          />
          <div
            role="group"
            aria-label="매치 거르기"
            className="flex gap-small overflow-x-auto px-inset-large pb-inset-medium"
          >
            {historyFilterOptions.map((option) => (
              <FilterChip
                key={option.value}
                label={option.label}
                selected={filter === option.value}
                onClick={() => selectFilter(option.value)}
              />
            ))}
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-small pt-large pb-extra-large">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`지난 매치를 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}
        {resource.status === "ready" && (
          <>
            <p className="typography-label-r-regular m-0 text-fg-neutral-tertiary">
              {filterLabel} {matches.length}건
            </p>
            {matches.length === 0 ? (
              <EmptyText lines={emptyLines[filter]} className="h-60" />
            ) : (
              matches.map((match) => (
                <MatchCard
                  key={match.id}
                  dateLabel={formatMatchDateTime(match.startsAt)}
                  courtName={match.courtName}
                  details={matchConditionDetails(match)}
                  priceLabel={matchCardPrice(match)}
                  badges={
                    <Badge variant={badgeVariant(match)}>
                      {historyBadgeLabel(match)}
                    </Badge>
                  }
                  to={historyItemPath(match)}
                />
              ))
            )}
          </>
        )}
      </div>
    </PageLayout>
  );
}
