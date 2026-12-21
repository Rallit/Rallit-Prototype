import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Badge } from "@/design-system/Badge";
import { BottomCTA } from "@/design-system/BottomCTA";
import { Divider } from "@/design-system/Divider";
import { Profile } from "@/design-system/Profile";
import { SheetHandle } from "@/design-system/SheetHandle";

type ProposalSheetProps = {
  expanded: boolean;
  onToggle: () => void;
  /** 시트가 차지하는 높이가 바뀌면 알립니다. 화면은 이만큼 아래를 비워 내용이 가리지 않게 합니다. */
  onHeightChange: (height: number) => void;
  nickname: string;
  isHost: boolean;
  /** "3년, NTRP 2.0" */
  careerNtrp: string;
  /** "여성, 20대" */
  genderAge: string | null;
  message: string | null;
  /** 회색 안내 상자 내용 */
  notice: ReactNode;
  error: string | null;
  canAccept: boolean;
  canReject: boolean;
  busy: boolean;
  onAccept: () => void;
  onReject: () => void;
};

// 받은 제안 상세(PLY-03-01)의 제안 시트입니다. 매치 상세 위에 떠 있고, 뒤의 매치 상세도 스크롤할 수 있습니다.
// 손잡이를 누르면 손잡이만 남기고 내려가고(PLY-03-03), 다시 누르면 올라옵니다.
export function ProposalSheet({
  expanded,
  onToggle,
  onHeightChange,
  nickname,
  isHost,
  careerNtrp,
  genderAge,
  message,
  notice,
  error,
  canAccept,
  canReject,
  busy,
  onAccept,
  onReject,
}: ProposalSheetProps) {
  const sheetRef = useRef<HTMLElement>(null);
  const handleRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    const handle = handleRef.current;
    if (!sheet || !handle) return;
    const report = () =>
      onHeightChange(expanded ? sheet.offsetHeight : handle.offsetHeight);
    report();
    const observer = new ResizeObserver(report);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, [expanded, onHeightChange]);

  return (
    <section
      ref={sheetRef}
      aria-label={`${nickname}님의 제안`}
      className={`fixed inset-x-0 bottom-0 z-20 mx-auto box-border flex w-full max-w-[480px] flex-col rounded-t-lg border-x-0 border-t border-b-0 border-solid border-stroke-neutral-default bg-neutral-default shadow-toast transition-transform duration-200 ease-out motion-reduce:transition-none ${expanded ? "translate-y-0" : "translate-y-[calc(100%-40px)]"}`}
    >
      <button
        ref={handleRef}
        type="button"
        aria-expanded={expanded}
        aria-label={expanded ? "제안 내용 내리기" : "제안 내용 올리기"}
        onClick={onToggle}
        className="box-border flex h-10 w-full shrink-0 cursor-pointer appearance-none items-start justify-center rounded-t-lg border-0 bg-transparent p-0 pt-inset-medium"
      >
        <SheetHandle />
      </button>

      <div inert={!expanded} className="flex flex-col">
        <div className="flex flex-col gap-large px-inset-large py-inset-extra-large">
          <div className="flex items-center gap-medium">
            <Profile size="M" />
            <div className="flex min-w-0 flex-col gap-micro">
              <div className="flex min-w-0 items-center gap-small">
                <strong className="typography-heading-bold truncate text-fg-neutral-default">
                  {nickname}
                </strong>
                {isHost && <Badge variant="blue">호스트</Badge>}
              </div>
              <p className="typography-label-r-medium m-0 flex items-center gap-small whitespace-nowrap text-fg-neutral-secondary">
                <span>{careerNtrp}</span>
                {genderAge && (
                  <>
                    <Divider orientation="vertical" length={16} />
                    <span>{genderAge}</span>
                  </>
                )}
              </p>
            </div>
          </div>
          {message && (
            <p className="typography-body-medium m-0 max-h-[72px] overflow-y-auto break-all whitespace-pre-line text-fg-neutral-default">
              {message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-small pb-[env(safe-area-inset-bottom,0px)]">
          <div className="typography-caption-r-regular mx-inset-large rounded-sm bg-neutral-weak p-inset-medium break-keep whitespace-pre-line text-fg-neutral-tertiary">
            {notice}
          </div>
          {error && (
            <p
              role="alert"
              className="typography-caption-r-regular m-0 mx-inset-large rounded-md bg-system-error px-inset-medium py-inset-small break-keep text-fg-system-error"
            >
              {error}
            </p>
          )}
          <div className="pt-inset-micro pb-inset-large">
            <BottomCTA
              layout="horizontal"
              secondaryAction={{
                variant: "tertiary",
                children: "거절하기",
                disabled: !canReject || busy,
                onClick: onReject,
              }}
              primaryAction={{
                children: busy ? "처리 중" : "수락하기",
                disabled: !canAccept || busy,
                onClick: onAccept,
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
