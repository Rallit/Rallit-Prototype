import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  createMyDemoActivity,
  getPlayerProfile,
  hasDemoActivity,
  listRecentPartners,
} from "@/apis/players";
import {
  acceptProposal,
  hideProposal,
  listMyProposals,
  rejectProposal,
} from "@/apis/proposals";
import { NoticeCard } from "@/components/common/NoticeCard";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { TabLayout } from "@/components/common/TabLayout";
import { LinkCard } from "@/components/player/LinkCard";
import { PlayerCard } from "@/components/player/PlayerCard";
import { PlayerTabSwitch } from "@/components/player/PlayerTabSwitch";
import { ReceivedProposalCard } from "@/components/player/ReceivedProposalCard";
import { SentProposalList } from "@/components/player/SentProposalList";
import { TextButton } from "@/design-system/TextButton";
import {
  errorMessage,
  formatCareer,
  formatNtrp,
} from "@/features/player/format";
import {
  ACCEPTED_TOAST,
  MATCHING_PLAYERS_PATH,
  PROFILE_SETUP_PATH,
  playerProfilePath,
  proposeEntry,
  readSocialToast,
  receivedProposalPath,
  type SocialToast,
} from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useHorizontalMouseDrag } from "@/hooks/useHorizontalMouseDrag";
import { useAuthContext } from "@/hooks/useAuthContext";

async function loadSocial(userId: string) {
  const [profile, proposals, partners, demoCreated] = await Promise.all([
    getPlayerProfile(userId),
    listMyProposals(),
    listRecentPartners(),
    hasDemoActivity(userId),
  ]);
  return { profile, proposals, partners, demoCreated };
}

// 플레이어 탭 > 소셜 (플레이어 소셜, 소셜 첫 진입)
// 주고받은 제안이나 함께 친 사람이 없으면 첫 진입 화면(빈 상태와 체험용 데이터 채우기)을 보여 줍니다.
export default function PlayerSocialPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(userId || null, () =>
    loadSocial(userId),
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  // PC에서 최근 함께 친 사람 목록을 마우스로 끌어 넘길 수 있게 합니다.
  const partnerDrag = useHorizontalMouseDrag();
  // 제안 보내기·받은 제안 화면에서 돌아올 때 경로 상태로 넘긴 토스트를 띄웁니다.
  const [toast, setToast] = useState<PageToastState>(() =>
    readSocialToast(location.state),
  );
  const hasRouteToast = readSocialToast(location.state) !== null;

  useEffect(() => {
    // 새로고침이나 뒤로 가기로 같은 토스트가 다시 뜨지 않게 경로 상태를 비웁니다.
    if (hasRouteToast) void navigate(".", { replace: true, state: null });
  }, [hasRouteToast, navigate]);

  async function run(id: string, action: () => Promise<SocialToast | null>) {
    setBusyId(id);
    try {
      const nextToast = await action();
      if (nextToast) setToast(nextToast);
      reload();
    } catch (error) {
      setToast({ message: errorMessage(error), error: true });
    } finally {
      setBusyId(null);
    }
  }

  const data = resource.status === "ready" ? resource.data : null;
  const profileCompleted = data?.profile?.profileCompleted ?? false;
  const received =
    data?.proposals.filter(
      (proposal) =>
        proposal.direction === "RECEIVED" && proposal.status === "PENDING",
    ) ?? [];
  const sent =
    data?.proposals.filter(
      (proposal) =>
        proposal.direction === "SENT" && proposal.status !== "CANCELED",
    ) ?? [];
  const partners = data?.partners ?? [];
  const isFirstVisit =
    received.length === 0 && sent.length === 0 && partners.length === 0;

  function startProposal(targetUserId: string) {
    const { to, state } = proposeEntry(profileCompleted, targetUserId);
    void navigate(to, { state });
  }

  return (
    <TabLayout title="플레이어">
      <div className="flex flex-col gap-inset-extra-large pt-inset-small pb-inset-extra-large">
        <PlayerTabSwitch />

        {resource.status === "loading" && <StatusMessage kind="loading" />}

        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`소셜 정보를 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}

        {data && (
          <>
            {!profileCompleted && (
              <LinkCard
                to={PROFILE_SETUP_PATH}
                tone="accent"
                title="프로필을 완성하고 제안을 받아보세요"
                description="채우면 플레이어 목록에 보여요"
              />
            )}

            {received.length > 0 && (
              <section className="flex flex-col gap-medium">
                <h2 className="typography-label-l-bold m-0 text-fg-neutral-default">
                  받은 제안 {received.length}
                </h2>
                {received.map((proposal) => (
                  <ReceivedProposalCard
                    key={proposal.id}
                    proposal={proposal}
                    busy={busyId === proposal.id}
                    onOpen={() =>
                      void navigate(receivedProposalPath(proposal.id))
                    }
                    onReject={() =>
                      void run(proposal.id, async () => {
                        await rejectProposal(proposal.id);
                        return { message: "제안을 거절했어요" };
                      })
                    }
                    onAccept={() =>
                      void run(proposal.id, async () => {
                        await acceptProposal(proposal.id);
                        return ACCEPTED_TOAST;
                      })
                    }
                  />
                ))}
              </section>
            )}

            {sent.length > 0 && (
              <section className="flex flex-col gap-medium">
                <h2 className="typography-label-l-bold m-0 text-fg-neutral-default">
                  보낸 제안 {sent.length}
                </h2>
                <SentProposalList
                  proposals={sent}
                  busyId={busyId}
                  onOpenProfile={(id) => void navigate(playerProfilePath(id))}
                  onHide={(id) =>
                    void run(id, async () => {
                      await hideProposal(id);
                      return null;
                    })
                  }
                />
                <p className="typography-caption-r-regular m-0 text-fg-neutral-tertiary">
                  거절되거나 만료된 제안은 7일 뒤 목록에서 사라져요
                </p>
              </section>
            )}

            {received.length === 0 && sent.length === 0 && (
              <NoticeCard
                title="아직 주고받은 제안이 없어요"
                description="나와 맞는 플레이어에게 먼저 경기를 제안해 보세요"
              />
            )}

            <LinkCard
              to={MATCHING_PLAYERS_PATH}
              title="나와 맞는 플레이어"
              description="실력, 활동 지역, 선호 시간을 바탕으로 추천해요"
            />

            {partners.length > 0 && (
              <section className="flex flex-col gap-large">
                <h2 className="typography-label-l-bold m-0 text-fg-neutral-default">
                  최근 함께 친 사람
                </h2>
                <div
                  {...partnerDrag}
                  className="-mx-unit-16 flex snap-x scroll-px-unit-16 gap-medium overflow-x-auto px-unit-16 [scrollbar-width:none]"
                >
                  {partners.map((partner) => (
                    <div
                      key={partner.userId}
                      className="flex w-[calc((100%-var(--spacing-gap-medium))/2)] shrink-0 snap-start"
                    >
                      <PlayerCard
                        nickname={partner.nickname}
                        badge={
                          partner.monthRank
                            ? `${partner.monthRank}위`
                            : undefined
                        }
                        career={formatCareer(partner.tennisStartedOn)}
                        ntrp={formatNtrp(partner.ntrp)}
                        onOpen={() =>
                          void navigate(playerProfilePath(partner.userId))
                        }
                        onPropose={() => startProposal(partner.userId)}
                        proposeDisabled={!partner.acceptsProposals}
                        className="flex-1"
                      />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {isFirstVisit && !data.demoCreated && (
              <div className="flex flex-col items-center gap-unit-4">
                <TextButton
                  label="체험용 데이터 채우기"
                  disabled={busyId === "demo"}
                  onClick={() =>
                    void run("demo", async () => {
                      await createMyDemoActivity();
                      return { message: "체험용 데이터를 채웠어요" };
                    })
                  }
                />
                <p className="typography-caption-s-regular m-0 text-center break-keep text-fg-neutral-tertiary">
                  받은 제안, 끝난 경기, 랭킹 기록을 가짜 데이터로 만들어 화면을
                  둘러볼 수 있어요
                </p>
              </div>
            )}
          </>
        )}
      </div>

      <PageToast toast={toast} onDismiss={() => setToast(null)} />
    </TabLayout>
  );
}
