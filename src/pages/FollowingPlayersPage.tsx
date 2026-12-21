import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import settingsIcon from "../../assets/icons/settings.svg";
import {
  followPlayer,
  listFollowedPlayers,
  unfollowPlayer,
} from "@/apis/follows";
import { StatusMessage } from "@/components/common/StatusMessage";
import { FollowedPlayerListItem } from "@/components/ranking/FollowedPlayerListItem";
import { FollowPickerSheet } from "@/components/ranking/FollowPickerSheet";
import { ActionButton } from "@/design-system/ActionButton";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { errorMessage } from "@/features/player/format";
import {
  PLAYER_RANKING_PATH,
  playerProfilePath,
} from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";
import { useFollowPicker } from "@/hooks/useFollowPicker";

// 관심 플레이어 전체보기(시안 4129:34372). 이번 달 순위가 높은 사람부터 보여 줍니다.
// 오른쪽 위 톱니를 누르면 편집: 별을 눌러 관심 플레이어에서 빼거나 다시 넣습니다.
export default function FollowingPlayersPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authState } = useAuthContext();
  const myUserId =
    authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource("follows", listFollowedPlayers);
  const [editing, setEditing] = useState(false);
  const [unfollowed, setUnfollowed] = useState<string[]>([]);
  const picker = useFollowPicker(myUserId, reload);
  const [pending, setPending] = useState<string[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);

  const goBack = () =>
    location.key === "default"
      ? void navigate(PLAYER_RANKING_PATH, { replace: true })
      : void navigate(-1);

  const players = resource.status === "ready" ? resource.data : null;
  // 목록을 새로 읽으면 편집 중에 뺀 사람은 이미 빠져 있으므로 표시를 비웁니다.
  // 새 목록이 비었으면 편집할 사람이 없으니 편집도 끝냅니다.
  const [seenPlayers, setSeenPlayers] = useState(players);
  if (players !== seenPlayers) {
    setSeenPlayers(players);
    setUnfollowed([]);
    if (players?.length === 0) setEditing(false);
  }

  function toggleEditing() {
    if (editing) {
      setSaveError(null);
      reload();
    }
    setEditing(!editing);
  }

  async function toggleFollow(userId: string) {
    if (pending.includes(userId)) return;
    const follow = unfollowed.includes(userId);
    setPending((current) => [...current, userId]);
    setSaveError(null);
    try {
      await (follow ? followPlayer(userId) : unfollowPlayer(userId));
      setUnfollowed((current) =>
        follow ? current.filter((id) => id !== userId) : [...current, userId],
      );
    } catch (caught) {
      setSaveError(errorMessage(caught));
    } finally {
      setPending((current) => current.filter((id) => id !== userId));
    }
  }

  // 편집을 마치면 다시 읽는 동안에도 뺀 사람을 바로 숨깁니다.
  const shownPlayers = (players ?? []).filter(
    (player) => editing || !unfollowed.includes(player.userId),
  );
  const count = (players?.length ?? 0) - unfollowed.length;

  return (
    <PageLayout
      background="weak"
      header={
        <Header
          variant="subpage"
          title="관심 플레이어"
          onBack={goBack}
          action={{
            icon: settingsIcon,
            label: editing ? "편집 끝내기" : "관심 플레이어 편집",
            disabled: !editing && count === 0,
            onClick: toggleEditing,
          }}
        />
      }
    >
      <div className="flex flex-col gap-extra-large pt-unit-20 pb-inset-extra-large">
        <div className="flex flex-col gap-micro">
          <h2 className="typography-heading-bold m-0 text-fg-neutral-default">
            나만의 랭킹보드
          </h2>
          <p className="typography-body-medium m-0 text-fg-neutral-tertiary">
            관심 있는 플레이어의 성장을 확인해요
          </p>
        </div>

        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`관심 플레이어를 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}
        {resource.status === "ready" && (
          <section
            aria-label="관심 플레이어"
            className="flex flex-col gap-large rounded-lg bg-neutral-default p-inset-large"
          >
            <h3 className="typography-headline-bold m-0 text-fg-neutral-default">
              관심 플레이어 {count}
            </h3>
            {editing && (
              <p className="typography-caption-r-regular m-0 -mt-medium text-fg-neutral-tertiary">
                별을 눌러 관심 플레이어에서 뺄 수 있어요
              </p>
            )}
            {saveError && (
              <p
                role="alert"
                className="typography-caption-r-regular m-0 text-fg-system-error"
              >
                저장하지 못했어요. {saveError}
              </p>
            )}
            {shownPlayers.length === 0 ? (
              <div className="flex flex-col items-center gap-medium py-inset-large text-center">
                <p className="typography-body-regular m-0 text-fg-neutral-tertiary">
                  아직 관심 플레이어가 없어요
                </p>
                <ActionButton variant="tertiary" onClick={picker.openPicker}>
                  관심 플레이어 추가
                </ActionButton>
              </div>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-micro p-0">
                {shownPlayers.map((player) => (
                  <FollowedPlayerListItem
                    key={player.userId}
                    player={player}
                    onOpen={() =>
                      void navigate(playerProfilePath(player.userId))
                    }
                    editing={editing}
                    following={!unfollowed.includes(player.userId)}
                    pending={pending.includes(player.userId)}
                    onToggle={() => void toggleFollow(player.userId)}
                  />
                ))}
              </ul>
            )}
            {editing && shownPlayers.length > 0 && (
              <ActionButton
                variant="tertiary"
                size="M"
                fullWidth
                onClick={picker.openPicker}
              >
                관심 플레이어 추가
              </ActionButton>
            )}
          </section>
        )}
      </div>

      <FollowPickerSheet {...picker.sheetProps} />
    </PageLayout>
  );
}
