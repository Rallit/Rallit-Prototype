import type { FollowCandidate } from "@/apis/follows.types";
import { StatusMessage } from "@/components/common/StatusMessage";
import { BottomSheet } from "@/design-system/BottomSheet";
import { Profile } from "@/design-system/Profile";
import { SearchField } from "@/design-system/SearchField";
import { formatCareer, formatNtrp } from "@/features/player/format";
import { FollowToggleButton } from "./FollowToggleButton";

type FollowPickerSheetProps = {
  open: boolean;
  onClose: () => void;
  query: string;
  onQueryChange: (query: string) => void;
  status: "loading" | "error" | "ready";
  errorMessage: string | null;
  /** 목록을 불러오지 못했을 때 다시 시도 */
  onRetry: () => void;
  candidates: FollowCandidate[];
  isFollowed: (userId: string) => boolean;
  isPending: (userId: string) => boolean;
  onToggle: (candidate: FollowCandidate) => void;
  /** 추가·해제를 저장하지 못했을 때 문구 */
  saveError: string | null;
};

// 관심 플레이어 추가 시트. Figma에 정식 화면이 없어 관심 플레이어 배너와 [추가] 칸(시안 4032:43703)에서 엽니다.
// 닉네임으로 찾고, 별을 눌러 바로 추가·해제합니다.
export function FollowPickerSheet({
  open,
  onClose,
  query,
  onQueryChange,
  status,
  errorMessage,
  onRetry,
  candidates,
  isFollowed,
  isPending,
  onToggle,
  saveError,
}: FollowPickerSheetProps) {
  return (
    <BottomSheet
      id="follow-picker"
      title="관심 플레이어 추가"
      open={open}
      onDismiss={onClose}
      className="h-[80dvh] overflow-y-auto"
    >
      {() => (
        <div className="flex flex-col gap-medium px-inset-large">
          <SearchField
            value={query}
            onValueChange={onQueryChange}
            placeholder="닉네임으로 찾기"
            aria-label="닉네임으로 찾기"
          />
          {saveError && (
            <p
              role="alert"
              className="typography-caption-r-regular m-0 text-fg-system-error"
            >
              저장하지 못했어요. {saveError}
            </p>
          )}
          {status === "loading" && <StatusMessage kind="loading" />}
          {status === "error" && (
            <StatusMessage
              kind="error"
              message={`플레이어를 불러오지 못했어요. ${errorMessage ?? ""}`}
              onRetry={onRetry}
            />
          )}
          {status === "ready" && candidates.length === 0 && (
            <p className="typography-body-regular m-0 py-inset-extra-large text-center text-fg-neutral-tertiary">
              {query.trim()
                ? "닉네임이 맞는 플레이어가 없어요"
                : "아직 고를 수 있는 플레이어가 없어요"}
            </p>
          )}
          {status === "ready" && candidates.length > 0 && (
            <ul className="m-0 flex list-none flex-col p-0">
              {candidates.map((candidate) => (
                <li
                  key={candidate.userId}
                  className="flex items-center gap-medium py-inset-small"
                >
                  <Profile size="S" />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="typography-label-l-bold truncate text-fg-neutral-default">
                      {candidate.nickname}
                    </span>
                    <span className="typography-caption-r-medium flex items-center gap-1.5 whitespace-nowrap text-fg-neutral-tertiary">
                      <span>NTRP {formatNtrp(candidate.ntrp)}</span>
                      <span
                        aria-hidden="true"
                        className="block h-[11px] w-px shrink-0 bg-stroke-neutral-default"
                      />
                      <span>
                        구력 {formatCareer(candidate.tennisStartedOn)}
                      </span>
                    </span>
                  </span>
                  <FollowToggleButton
                    following={isFollowed(candidate.userId)}
                    nickname={candidate.nickname}
                    disabled={isPending(candidate.userId)}
                    onToggle={() => onToggle(candidate)}
                    className="-mr-2.5"
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
