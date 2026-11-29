import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { getPlayerProfile, listProposalPlayers } from "@/apis/players";
import { NoticeCard } from "@/components/common/NoticeCard";
import { StatusMessage } from "@/components/common/StatusMessage";
import { PlayerCard } from "@/components/player/PlayerCard";
import { FilterChip } from "@/design-system/FilterChip";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { formatCareer, formatNtrp } from "@/features/player/format";
import {
  filterMatchingPlayers,
  matchingFilterOptions,
  matchingReasonLabel,
  type MatchingFilter,
} from "@/features/player/options";
import {
  PLAYER_SOCIAL_PATH,
  PROFILE_SETUP_PATH,
  playerProfilePath,
  proposeEntry,
} from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

async function loadMatching(userId: string) {
  const [profile, players] = await Promise.all([
    getPlayerProfile(userId),
    listProposalPlayers(),
  ]);
  return { profile, players };
}

// 나와 맞는 플레이어. 경기 제안 받기를 켠 플레이어 중 실력·지역·시간이 맞는 사람을 2열로 보여 줍니다.
export default function MatchingPlayersPage() {
  const navigate = useNavigate();
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(userId || null, () =>
    loadMatching(userId),
  );
  const [filter, setFilter] = useState<MatchingFilter>("ALL");

  const data = resource.status === "ready" ? resource.data : null;
  const profileCompleted = data?.profile?.profileCompleted ?? false;
  const players = data ? filterMatchingPlayers(data.players, filter) : [];

  function startProposal(targetUserId: string) {
    const { to, state } = proposeEntry(profileCompleted, targetUserId);
    void navigate(to, { state });
  }

  return (
    <PageLayout
      background="weak"
      header={
        <Header
          variant="subpage"
          title="나와 맞는 플레이어"
          tone="strong"
          onBack={() => void navigate(PLAYER_SOCIAL_PATH)}
        />
      }
    >
      <div className="flex flex-col gap-medium pt-inset-small pb-inset-extra-large">
        <div
          role="group"
          aria-label="맞는 이유"
          className="-mx-unit-16 flex gap-small overflow-x-auto px-unit-16 [scrollbar-width:none]"
        >
          {matchingFilterOptions.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              selected={filter === option.value}
              onClick={() => setFilter(option.value)}
            />
          ))}
        </div>

        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`플레이어를 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}

        {data && (
          <>
            {!profileCompleted && (
              <p className="typography-caption-r-regular m-0 rounded-md bg-secondary-inverse px-inset-medium py-inset-small break-keep text-fg-accent-default">
                지금은 실력만 보고 추천해요.{" "}
                <Link
                  to={PROFILE_SETUP_PATH}
                  className="text-fg-accent-default"
                >
                  프로필을 완성
                </Link>
                하면 지역과 시간까지 맞춰 볼게요.
              </p>
            )}
            <p className="typography-label-r-medium m-0 text-fg-neutral-secondary">
              {players.length}명
            </p>
            {players.length === 0 ? (
              <NoticeCard
                title="조건에 맞는 플레이어가 아직 없어요"
                description="다른 조건을 골라 보거나 나중에 다시 확인해 주세요"
              />
            ) : (
              <ul className="m-0 grid list-none grid-cols-2 gap-medium p-0">
                {players.map((player) => (
                  <li key={player.userId} className="flex">
                    <PlayerCard
                      nickname={player.nickname}
                      badge={matchingReasonLabel(player, filter)}
                      career={formatCareer(player.tennisStartedOn)}
                      ntrp={formatNtrp(player.ntrp)}
                      onOpen={() =>
                        void navigate(playerProfilePath(player.userId))
                      }
                      onPropose={() => startProposal(player.userId)}
                      className="flex-1"
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </PageLayout>
  );
}
