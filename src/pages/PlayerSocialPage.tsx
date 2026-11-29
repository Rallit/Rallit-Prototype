import { useState } from "react";
import { useNavigate } from "react-router";
import alertIcon from "../../assets/icons/toast-alert-round.svg";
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
import { StatusMessage } from "@/components/common/StatusMessage";
import { TabLayout } from "@/components/common/TabLayout";
import { LinkCard } from "@/components/player/LinkCard";
import { PlayerCard } from "@/components/player/PlayerCard";
import { PlayerTabSwitch } from "@/components/player/PlayerTabSwitch";
import { ReceivedProposalCard } from "@/components/player/ReceivedProposalCard";
import { SentProposalList } from "@/components/player/SentProposalList";
import { TextButton } from "@/design-system/TextButton";
import { Toast } from "@/design-system/Toast";
import {
  errorMessage,
  formatCareer,
  formatNtrp,
} from "@/features/player/format";
import {
  MATCHING_PLAYERS_PATH,
  PROFILE_SETUP_PATH,
  playerProfilePath,
  proposeEntry,
  receivedProposalPath,
} from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

type ToastState = { message: string; error?: boolean } | null;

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
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(userId || null, () =>
    loadSocial(userId),
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState>(null);

  async function run(id: string, action: () => Promise<string | null>) {
    setBusyId(id);
    try {
      const message = await action();
      if (message) setToast({ message });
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
                        return "제안을 거절했어요";
                      })
                    }
                    onAccept={() =>
                      void run(proposal.id, async () => {
                        await acceptProposal(proposal.id);
                        return "수락했어요. 매치 현황에서 입금해 주세요";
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
                <div className="-mx-unit-16 flex snap-x scroll-px-unit-16 gap-medium overflow-x-auto px-unit-16 [scrollbar-width:none]">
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
                      return "체험용 데이터를 채웠어요";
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

      <Toast
        message={toast?.message ?? null}
        icon={toast?.error ? alertIcon : undefined}
        onDismiss={() => setToast(null)}
        className="pointer-events-none fixed inset-x-0 bottom-[96px] z-20 flex justify-center px-unit-16"
      />
    </TabLayout>
  );
}
