import { useEffect, useId, useState, type ReactNode } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import spinnerIcon from "../../assets/icons/spinner.svg";
import { isOpenMatchOutcomeUnknown, openMatch } from "@/apis/matchCreate";
import type { MatchFormat } from "@/apis/matches.types";
import type { AgeGroup, Gender } from "@/apis/onboarding.types";
import { getPlayerProfile } from "@/apis/players";
import { StatusMessage } from "@/components/common/StatusMessage";
import { ChoiceDialog } from "@/components/match-create/ChoiceDialog";
import { BottomCTA } from "@/design-system/BottomCTA";
import { Checkbox } from "@/design-system/Checkbox";
import { Header } from "@/design-system/Header";
import { NumberStepper } from "@/design-system/NumberStepper";
import { PageLayout } from "@/design-system/PageLayout";
import { RangeSlider } from "@/design-system/RangeSlider";
import { SelectionChip } from "@/design-system/SelectionChip";
import { TextInputField } from "@/design-system/TextInputField";
import {
  clearDraft,
  isCourtStepComplete,
  loadDraft,
  markOpenedFrom,
  saveDraft,
  toOpenMatchInput,
  type InfoStepDraft,
  type MatchCreateDraft,
} from "@/features/match-create/draft";
import {
  AGE_OPTIONS,
  FORMAT_OPTIONS,
  NTRP_MAX,
  NTRP_MIN,
  NTRP_STEP,
  defaultNtrpRange,
  formatFeeInput,
  formatNtrpTick,
} from "@/features/match-create/options";
import {
  isRecruitValid,
  normalizeRecruit,
  recruitLimits,
} from "@/features/match-create/recruit";
import { MATCH_CREATE_PATH, matchOpenedPath } from "@/features/match/paths";
import { MATCH_STATUS_PATH } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

// HOME-04-01/02 매치 열기(매치 정보): 매치 유형, 모집 인원, 권장 NTRP, 선호 나이대, 참가비를 받고 매치를 엽니다.
// 코트 정보(HOME-03)를 채우지 않고 들어오면 코트 정보 화면으로 돌려보냅니다.
// 참가비는 안내용 금액이고 결제는 하지 않습니다.

/** 서버가 등록할 수 없다고 답했을 때 */
const OPEN_FAILED_MESSAGE = "매치 등록에 실패했어요. 다시 시도해주세요";
/** 답을 받지 못해 등록됐는지 알 수 없을 때 */
const OPEN_UNKNOWN_MESSAGE = "매치 등록 여부를 확인하지 못했어요.";

/** 서버가 알려 준 이유(RL 오류 코드의 한국어 문구)가 있으면 그것을, 아니면 기본 실패 문구를 보여 줍니다. */
function openFailureMessage(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string" &&
    /^RL\d{3}$/.test(error.code) &&
    "message" in error &&
    typeof error.message === "string" &&
    error.message
  ) {
    return error.message;
  }
  return OPEN_FAILED_MESSAGE;
}

/** 코트 정보 화면의 기록 key. 매치를 연 뒤 그 화면으로 돌아오면 나가게 하려고 받습니다. */
function createEntryKey(state: unknown) {
  return typeof state === "object" &&
    state !== null &&
    "createKey" in state &&
    typeof state.createKey === "string"
    ? state.createKey
    : null;
}

function fromCreateStep(state: unknown) {
  return (
    typeof state === "object" &&
    state !== null &&
    "fromCreate" in state &&
    state.fromCreate === true
  );
}

export default function MatchCreateInfoPage() {
  const { authState } = useAuthContext();
  const userId =
    authState.status === "authenticated" ? authState.user.id : null;
  const [draft, setDraft] = useState<MatchCreateDraft | null>(() =>
    loadDraft(userId),
  );

  if (!draft || !isCourtStepComplete(draft.court)) {
    return <Navigate to={MATCH_CREATE_PATH} replace />;
  }

  return <MatchInfoForm draft={draft} onChange={setDraft} />;
}

type MatchInfoFormProps = {
  draft: MatchCreateDraft;
  onChange: (draft: MatchCreateDraft) => void;
};

function MatchInfoForm({ draft, onChange }: MatchInfoFormProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { authState } = useAuthContext();
  const userId =
    authState.status === "authenticated" ? authState.user.id : null;
  const [profile, reloadProfile] = useAsyncResource(
    userId ? `match-create-host:${userId}` : null,
    () => getPlayerProfile(userId ?? ""),
  );
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  // 답을 받지 못했으면 매치가 이미 열렸을 수 있습니다. 두 번 열지 않게 [매칭 시작]을 막고,
  // 화면을 나가려 하면 매치 현황에서 확인하라고 알려 줍니다(HOME-04-02, 4115:38169).
  const [outcomeUnknown, setOutcomeUnknown] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const ids = useId();

  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

  const info = draft.info;
  const host = profile.status === "ready" ? profile.data : null;
  const hostGender: Gender | null = host?.gender ?? null;
  const ntrpRange = info.ntrpRange ?? defaultNtrpRange(host?.ntrp ?? null);
  const limits = recruitLimits(info, hostGender);

  function updateInfo(patch: Partial<InfoStepDraft>, normalize = false) {
    const next = { ...info, ...patch };
    onChange({
      ...draft,
      info: normalize ? normalizeRecruit(next, hostGender) : next,
    });
    setFailure(null);
  }

  function selectFormat(format: MatchFormat) {
    updateInfo(
      {
        format,
        isRanking: format === "RALLY" ? false : info.isRanking,
      },
      true,
    );
  }

  function toggleSameGender(checked: boolean) {
    updateInfo(
      {
        sameGenderOnly: checked,
        format: checked && info.format === "MIXED_DOUBLES" ? null : info.format,
      },
      true,
    );
  }

  function toggleAge(ageGroup: AgeGroup) {
    updateInfo({
      ageGroups: info.ageGroups.includes(ageGroup)
        ? info.ageGroups.filter((value) => value !== ageGroup)
        : [...info.ageGroups, ageGroup],
    });
  }

  function toggleAnyAge(checked: boolean) {
    updateInfo({ anyAge: checked, ageGroups: checked ? [] : info.ageGroups });
  }

  function goBack() {
    if (submitting) return;
    if (outcomeUnknown) {
      setLeaveOpen(true);
      return;
    }
    if (fromCreateStep(location.state)) void navigate(-1);
    else void navigate(MATCH_CREATE_PATH, { replace: true });
  }

  async function submit() {
    if (submitting || outcomeUnknown) return;
    const input = toOpenMatchInput(draft, ntrpRange);
    if (!input) return;
    setSubmitting(true);
    setFailure(null);
    try {
      const matchId = await openMatch(input);
      clearDraft();
      markOpenedFrom(createEntryKey(location.state));
      void navigate(matchOpenedPath(matchId), { replace: true });
    } catch (error) {
      setSubmitting(false);
      if (isOpenMatchOutcomeUnknown(error)) setOutcomeUnknown(true);
      else setFailure(openFailureMessage(error));
    }
  }

  function leaveToMatchStatus() {
    setLeaveOpen(false);
    clearDraft();
    void navigate(MATCH_STATUS_PATH, { replace: true });
  }

  const notice = outcomeUnknown ? OPEN_UNKNOWN_MESSAGE : failure;
  const ageChosen = info.anyAge || info.ageGroups.length > 0;
  const canSubmit =
    host !== null &&
    !outcomeUnknown &&
    info.format !== null &&
    isRecruitValid(info, hostGender) &&
    ageChosen;

  return (
    <PageLayout
      header={<Header variant="subpage" title="매치 열기" onBack={goBack} />}
      footer={
        <div className="flex flex-col gap-medium py-inset-medium">
          {notice && (
            <p
              role="alert"
              className="typography-caption-r-regular m-0 px-inset-large text-center text-fg-system-error"
            >
              {notice}
            </p>
          )}
          <BottomCTA
            layout="horizontal"
            secondaryAction={{
              variant: "tertiary",
              children: "이전",
              onClick: goBack,
            }}
            primaryAction={{
              children: submitting ? (
                <img
                  src={spinnerIcon}
                  alt="매치를 여는 중"
                  className="block size-8 animate-spin"
                />
              ) : (
                "매칭 시작"
              ),
              "aria-busy": submitting || undefined,
              disabled: !canSubmit && !submitting,
              onClick: () => void submit(),
            }}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-extra-large pt-inset-large-plus pb-extra-large">
        <div className="flex flex-col gap-micro">
          <h2 className="typography-heading-bold m-0 text-fg-neutral-default">
            매치 정보를 알려주세요
          </h2>
          <p className="typography-body-medium m-0 text-fg-neutral-tertiary">
            이 조건을 기반으로 매칭이 공개돼요
          </p>
        </div>

        {profile.status === "loading" && <StatusMessage kind="loading" />}
        {profile.status === "error" && (
          <StatusMessage
            kind="error"
            message={profile.message}
            onRetry={reloadProfile}
          />
        )}

        {host && (
          <>
            <Section label="매치 유형" labelId={`${ids}-format`}>
              <div className="flex flex-col gap-medium">
                <div
                  role="group"
                  aria-labelledby={`${ids}-format`}
                  className="flex flex-wrap gap-small"
                >
                  {FORMAT_OPTIONS.map((option) => (
                    <SelectionChip
                      key={option.value}
                      label={option.label}
                      selected={info.format === option.value}
                      disabled={
                        option.value === "MIXED_DOUBLES" && info.sameGenderOnly
                      }
                      onClick={() => selectFormat(option.value)}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-large">
                  <CheckboxRow
                    label="동성만"
                    checked={info.sameGenderOnly}
                    onChange={toggleSameGender}
                  />
                  <CheckboxRow
                    label="랭킹 매치"
                    checked={info.format !== "RALLY" && info.isRanking}
                    disabled={info.format === "RALLY"}
                    onChange={(checked) => updateInfo({ isRanking: checked })}
                  />
                </div>
              </div>
            </Section>

            <Section label="모집 인원" labelId={`${ids}-recruit`}>
              <div
                role="group"
                aria-labelledby={`${ids}-recruit`}
                className="flex gap-small"
              >
                <NumberStepper
                  label="남자"
                  value={info.recruitMale}
                  max={limits.male.max}
                  disabled={limits.male.disabled}
                  className="min-w-0 flex-1"
                  onChange={(value) => updateInfo({ recruitMale: value })}
                />
                <NumberStepper
                  label="여자"
                  value={info.recruitFemale}
                  max={limits.female.max}
                  disabled={limits.female.disabled}
                  className="min-w-0 flex-1"
                  onChange={(value) => updateInfo({ recruitFemale: value })}
                />
              </div>
            </Section>

            <Section label="권장 NTRP">
              <RangeSlider
                min={NTRP_MIN}
                max={NTRP_MAX}
                step={NTRP_STEP}
                minLabel="권장 NTRP 최소"
                maxLabel="권장 NTRP 최대"
                formatValue={formatNtrpTick}
                value={ntrpRange}
                onChange={([minimum, maximum]) =>
                  updateInfo({ ntrpRange: [minimum, maximum] })
                }
              />
            </Section>

            <Section label="선호 나이대" labelId={`${ids}-age`}>
              <div className="flex flex-col gap-medium">
                <div
                  role="group"
                  aria-labelledby={`${ids}-age`}
                  className="flex flex-wrap gap-small"
                >
                  {AGE_OPTIONS.map((option) => (
                    <SelectionChip
                      key={option.value}
                      label={option.label}
                      selected={info.ageGroups.includes(option.value)}
                      disabled={info.anyAge}
                      onClick={() => toggleAge(option.value)}
                    />
                  ))}
                </div>
                <CheckboxRow
                  label="상관없음"
                  checked={info.anyAge}
                  onChange={toggleAnyAge}
                />
              </div>
            </Section>

            <Section label="참가비" htmlFor={`${ids}-fee`}>
              <TextInputField
                id={`${ids}-fee`}
                inputMode="numeric"
                autoComplete="off"
                placeholder="참가비를 입력해주세요"
                value={info.fee}
                onChange={(event) =>
                  updateInfo({ fee: formatFeeInput(event.target.value) })
                }
              />
            </Section>
          </>
        )}
      </div>

      <ChoiceDialog
        open={leaveOpen}
        title={OPEN_UNKNOWN_MESSAGE}
        description="매치가 이미 등록됐을 수 있어요. 나간 뒤 매치 현황에서 확인해 주세요."
        cancelLabel="돌아가기"
        confirmLabel="나가기"
        onCancel={() => setLeaveOpen(false)}
        onConfirm={leaveToMatchStatus}
      />
    </PageLayout>
  );
}

type SectionProps = {
  label: string;
  labelId?: string;
  htmlFor?: string;
  children: ReactNode;
};

/** 이름표와 입력 칸 한 묶음. 이름표는 입력 칸 12px 위에 둡니다. */
function Section({ label, labelId, htmlFor, children }: SectionProps) {
  const labelStyle = "typography-label-r-medium m-0 text-fg-neutral-secondary";
  return (
    <div className="flex flex-col gap-medium">
      {htmlFor ? (
        <label id={labelId} htmlFor={htmlFor} className={labelStyle}>
          {label}
        </label>
      ) : (
        <p id={labelId} className={labelStyle}>
          {label}
        </p>
      )}
      {children}
    </div>
  );
}

type CheckboxRowProps = {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
};

function CheckboxRow({ label, checked, disabled, onChange }: CheckboxRowProps) {
  return (
    <label
      className={`flex w-fit items-center gap-micro ${disabled ? "cursor-default" : "cursor-pointer"}`}
    >
      <Checkbox
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span
        className={`typography-label-l-medium ${disabled ? "text-fg-neutral-subtle" : "text-fg-neutral-secondary"}`}
      >
        {label}
      </span>
    </label>
  );
}
