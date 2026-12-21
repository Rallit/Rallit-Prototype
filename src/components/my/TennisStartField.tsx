import { useId, useState } from "react";
import { BottomCTA } from "@/design-system/BottomCTA";
import { BottomSheet } from "@/design-system/BottomSheet";
import { NumberWheel } from "@/design-system/NumberWheel";
import { Select } from "@/design-system/Select";
import type { YearMonth } from "@/features/my/profileForm";

type TennisStartFieldProps = {
  value: YearMonth | null;
  onChange: (value: YearMonth) => void;
};

const FIRST_YEAR = 1950;

// 프로필 수정(MY-01-03)의 테니스 시작 시기(구력). 연·월 휠을 시트로 엽니다.
export function TennisStartField({ value, onChange }: TennisStartFieldProps) {
  const labelId = useId();
  const sheetId = useId();
  const [draft, setDraft] = useState<YearMonth | null>(null);
  const [openedAt, setOpenedAt] = useState(() => new Date());
  const currentYear = openedAt.getFullYear();
  const currentMonth = openedAt.getMonth() + 1;
  const monthLimit = draft?.year === currentYear ? currentMonth : 12;

  function open() {
    const now = new Date();
    setOpenedAt(now);
    setDraft(value ?? { year: now.getFullYear(), month: now.getMonth() + 1 });
  }

  return (
    <div className="flex flex-col gap-medium">
      <p
        id={labelId}
        className="typography-label-r-medium m-0 text-fg-neutral-secondary"
      >
        테니스 시작 시기
      </p>
      <Select
        aria-labelledby={labelId}
        aria-haspopup="dialog"
        aria-controls={sheetId}
        aria-expanded={draft !== null}
        placeholder="선택해주세요"
        value={value ? `${value.year}년 ${value.month}월` : undefined}
        onClick={open}
      />
      <BottomSheet
        id={sheetId}
        title="테니스 시작 시기"
        open={draft !== null}
        onDismiss={() => setDraft(null)}
      >
        {(dismiss) =>
          draft && (
            <>
              <div className="flex gap-small px-inset-large py-inset-extra-large">
                <NumberWheel
                  label="시작 연도"
                  unit="년"
                  first={FIRST_YEAR}
                  last={currentYear}
                  value={draft.year}
                  onChange={(year) =>
                    setDraft(
                      (previous) =>
                        previous && {
                          year,
                          month: Math.min(
                            previous.month,
                            year === currentYear ? currentMonth : 12,
                          ),
                        },
                    )
                  }
                />
                <NumberWheel
                  label="시작 월"
                  unit="월"
                  first={1}
                  last={monthLimit}
                  value={Math.min(draft.month, monthLimit)}
                  onChange={(month) =>
                    setDraft((previous) => previous && { ...previous, month })
                  }
                />
              </div>
              <BottomCTA
                primaryAction={{
                  children: "확인",
                  onClick: () =>
                    dismiss(() =>
                      onChange({
                        year: draft.year,
                        month: Math.min(draft.month, monthLimit),
                      }),
                    ),
                }}
              />
            </>
          )
        }
      </BottomSheet>
    </div>
  );
}
