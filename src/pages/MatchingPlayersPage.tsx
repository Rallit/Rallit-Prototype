import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import filterIcon from "../../assets/icons/filter.svg";
import {
  getPlayerProfile,
  listProposalPlayers,
  listRecentPartners,
} from "@/apis/players";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { PlayerFilterSheet } from "@/components/player/PlayerFilterSheet";
import { RecentPartnerCard } from "@/components/player/RecentPartnerCard";
import { RecommendedPlayerCard } from "@/components/player/RecommendedPlayerCard";
import { FilterChip } from "@/design-system/FilterChip";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { formatCareer, formatNtrp } from "@/features/player/format";
import {
  PLAYER_SOCIAL_PATH,
  MATCHING_PLAYERS_PATH,
  playerProfilePath,
  proposePath,
  readSocialToast,
} from "@/features/player/paths";
import {
  ownBackTarget,
  type BackTarget,
  type ProposeReturnState,
} from "@/features/social/navigation";
import {
  filterPlayers,
  playerFilterOptions,
  recommendBadge,
  toggleFilter,
  type PlayerFilter,
} from "@/features/social/players";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";
import { useHorizontalMouseDrag } from "@/hooks/useHorizontalMouseDrag";

async function loadPlayers(userId: string) {
  const [profile, players, partners] = await Promise.all([
    getPlayerProfile(userId),
    listProposalPlayers(),
    listRecentPartners(),
  ]);
  return { profile, players, partners };
}

// 플레이어 찾기 (PLY-02-01)
// 위에는 내가 최근 진행한 3개 매치를 함께한 사람을 가로로, 아래에는 경기 제안을 받는 추천 플레이어를 2열로 보여 줍니다.
// 최근 함께한 사람 카드의 [제안]은 매치 제안(PLY-02-02)으로, 추천 카드는 그 플레이어의 프로필로 갑니다.
// 제안을 보내면 이 화면으로 돌아와 "<닉네임>님에게 경기를 제안했어요" 토스트(PLY-02-04)를 띄웁니다.
export default function MatchingPlayersPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [toast, setToast] = useState<PageToastState>(() =>
    readSocialToast(location.state),
  );
  const hasRouteToast = readSocialToast(location.state) !== null;
  // 제안을 보내고 이 화면으로 바뀌어 왔으면 뒤로 가기가 그만큼 더 돌아갑니다.
  const [back] = useState<BackTarget>(() =>
    ownBackTarget(location.state, location.key === "default"),
  );
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(userId || null, () =>
    loadPlayers(userId),
  );
  const [filters, setFilters] = useState<PlayerFilter[]>([]);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const partnerDrag = useHorizontalMouseDrag();

  useEffect(() => {
    // 새로고침이나 뒤로 가기로 같은 토스트가 다시 뜨지 않게 토스트만 경로 상태에서 지웁니다.
    if (hasRouteToast) void navigate(".", { replace: true, state: { back } });
  }, [hasRouteToast, navigate, back]);

  const data = resource.status === "ready" ? resource.data : null;
  const players = data ? filterPlayers(data.players, filters) : [];

  function propose(targetUserId: string) {
    const state: ProposeReturnState = {
      returnTo: MATCHING_PLAYERS_PATH,
      parentBack: back,
    };
    void navigate(proposePath(targetUserId), { state });
  }

  function toggle(filter: PlayerFilter) {
    setFilters((current) => toggleFilter(current, filter));
  }

  return (
    <PageLayout
      background="weak"
      header={
        <Header
          variant="subpage"
          title="플레이어 찾기"
          onBack={() =>
            back === "home"
              ? void navigate(PLAYER_SOCIAL_PATH, { replace: true })
              : void navigate(-back)
          }
        />
      }
    >
      <div className="flex flex-col gap-extra-large pt-inset-small pb-inset-extra-large">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`플레이어를 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}

        {data && data.partners.length > 0 && (
          <section
            aria-labelledby="recent-partners-title"
            className="flex flex-col gap-medium"
          >
            <div className="flex flex-col gap-micro">
              <h2
                id="recent-partners-title"
                className="typography-heading-bold m-0 text-fg-neutral-default"
              >
                최근 함께한 사람
              </h2>
              <p className="typography-body-regular m-0 break-keep text-fg-neutral-secondary">
                최근 진행한 3개 매치를 함께한 플레이어예요
              </p>
            </div>
            <div
              {...partnerDrag}
              className="-mx-unit-16 flex gap-micro overflow-x-auto px-unit-16 [scrollbar-width:none]"
            >
              {data.partners.map((partner) => (
                <RecentPartnerCard
                  key={partner.userId}
                  nickname={partner.nickname}
                  badge={
                    partner.monthRank ? `${partner.monthRank}위` : undefined
                  }
                  career={formatCareer(partner.tennisStartedOn)}
                  ntrp={formatNtrp(partner.ntrp)}
                  profilePath={playerProfilePath(partner.userId)}
                  proposeDisabled={!partner.acceptsProposals}
                  onPropose={() => propose(partner.userId)}
                />
              ))}
            </div>
          </section>
        )}

        {data && (
          <section
            aria-labelledby="recommended-players-title"
            className="flex flex-col gap-medium"
          >
            <h2
              id="recommended-players-title"
              className="typography-heading-bold m-0 text-fg-neutral-default"
            >
              추천 플레이어
            </h2>
            <div
              role="group"
              aria-label="추천 조건"
              className="-mx-unit-16 flex gap-micro overflow-x-auto px-unit-16 [scrollbar-width:none]"
            >
              <button
                type="button"
                aria-label="추천 조건 자세히 고르기"
                aria-haspopup="dialog"
                onClick={() => setFilterSheetOpen(true)}
                className="box-border flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-pill border-0 bg-neutral-default p-0 inset-ring inset-ring-stroke-neutral-default"
              >
                <img src={filterIcon} alt="" className="block" />
              </button>
              {playerFilterOptions.map((option) => (
                <FilterChip
                  key={option.value}
                  label={option.label}
                  selected={filters.includes(option.value)}
                  onClick={() => toggle(option.value)}
                />
              ))}
            </div>
            {players.length === 0 ? (
              <p className="typography-body-regular m-0 py-inset-extra-large text-center break-keep text-fg-neutral-tertiary">
                {filters.length > 0
                  ? "조건에 맞는 플레이어가 아직 없어요"
                  : "추천할 플레이어가 아직 없어요"}
              </p>
            ) : (
              <ul className="m-0 grid list-none grid-cols-2 gap-small p-0">
                {players.map((player) => (
                  <li key={player.userId} className="flex min-w-0 flex-col">
                    <RecommendedPlayerCard
                      nickname={player.nickname}
                      badge={recommendBadge(player, data.profile)}
                      career={formatCareer(player.tennisStartedOn)}
                      ntrp={formatNtrp(player.ntrp)}
                      to={playerProfilePath(player.userId)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      <PlayerFilterSheet
        open={filterSheetOpen}
        selected={filters}
        onToggle={toggle}
        onClose={() => setFilterSheetOpen(false)}
      />
      <PageToast toast={toast} onDismiss={() => setToast(null)} bottom="page" />
    </PageLayout>
  );
}
