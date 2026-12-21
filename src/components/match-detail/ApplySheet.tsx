import { useId, useState } from "react";
import spinnerIcon from "../../../assets/icons/spinner.svg";
import type { MatchCard } from "@/apis/matches.types";
import { BottomCTA } from "@/design-system/BottomCTA";
import { BottomSheet } from "@/design-system/BottomSheet";
import { Checkbox } from "@/design-system/Checkbox";
import { SummaryBox } from "@/design-system/SummaryBox";
import {
  matchFormatCondition,
  summaryDateLabel,
  summaryTimeLabel,
} from "@/features/home/labels";
import {
  CANCEL_POLICY_LINES,
  CANCEL_POLICY_TITLE,
} from "@/features/match-detail/policy";

type ApplySheetProps = {
  match: MatchCard;
  /** 참가 신청을 보냅니다. 실패하면 오류를 던집니다. */
  onSubmit: () => Promise<void>;
  onApplied: () => void;
  onFailed: (error: unknown) => void;
  onClose: () => void;
};

// 참가 신청 시트(HOME-02-02)입니다. 취소 규정을 확인해야 [신청하기]가 켜집니다.
// 신청하는 동안에는 버튼에 스피너를 보이고 시트를 닫지 못하게 합니다.
export function ApplySheet({
  match,
  onSubmit,
  onApplied,
  onFailed,
  onClose,
}: ApplySheetProps) {
  const [submitting, setSubmitting] = useState(false);

  return (
    <BottomSheet
      id="match-apply-sheet"
      title="참가 신청"
      open
      backdrop="overlay"
      dismissible={!submitting}
      onDismiss={onClose}
    >
      {(dismiss) => (
        <ApplyForm
          match={match}
          submitting={submitting}
          onCancel={() => dismiss()}
          onSubmit={async () => {
            setSubmitting(true);
            try {
              await onSubmit();
              dismiss(onApplied);
            } catch (error) {
              dismiss(() => onFailed(error));
            }
          }}
        />
      )}
    </BottomSheet>
  );
}

type ApplyFormProps = {
  match: MatchCard;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: () => void;
};

function ApplyForm({ match, submitting, onCancel, onSubmit }: ApplyFormProps) {
  const checkboxId = useId();
  const [agreed, setAgreed] = useState(false);

  return (
    <>
      <div className="flex flex-col gap-large p-inset-large">
        <SummaryBox
          date={summaryDateLabel(match.startsAt)}
          time={summaryTimeLabel(match.startsAt, match.endsAt)}
          region={match.courtName}
          regionLabel="장소"
          matchType={matchFormatCondition(match)}
        />
        <div className="flex flex-col gap-medium">
          <section className="flex flex-col gap-medium">
            <h3 className="typography-label-r-medium m-0 text-fg-neutral-default">
              {CANCEL_POLICY_TITLE}
            </h3>
            <ul className="typography-label-r-regular m-0 list-none break-keep p-0 text-fg-neutral-secondary">
              {CANCEL_POLICY_LINES.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
          <div className="flex items-center gap-micro">
            <Checkbox
              id={checkboxId}
              checked={agreed}
              disabled={submitting}
              onChange={(event) => setAgreed(event.currentTarget.checked)}
            />
            <label
              htmlFor={checkboxId}
              className="typography-label-r-medium text-fg-neutral-secondary"
            >
              {CANCEL_POLICY_TITLE}을 확인했어요 (필수)
            </label>
          </div>
        </div>
      </div>
      <div className="pt-inset-large">
        <BottomCTA
          layout="horizontal"
          secondaryAction={{
            variant: "tertiary",
            children: "취소",
            "aria-disabled": submitting || undefined,
            onClick: () => {
              if (!submitting) onCancel();
            },
          }}
          primaryAction={{
            disabled: !agreed,
            "aria-busy": submitting || undefined,
            "aria-label": submitting ? "신청하는 중" : undefined,
            onClick: () => {
              if (!submitting) onSubmit();
            },
            children: submitting ? (
              <img
                src={spinnerIcon}
                alt=""
                className="block size-8 animate-spin"
              />
            ) : (
              "신청하기"
            ),
          }}
        />
      </div>
    </>
  );
}
