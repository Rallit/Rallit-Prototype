import { useState, type ReactNode } from "react";
import {
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router";
import { listCourts, listOpenMatches } from "@/apis/matches";
import type { Court, MatchCard } from "@/apis/matches.types";
import { getPlayerProfile } from "@/apis/players";
import type { PlayerProfile } from "@/apis/players.types";
import { sendProposal } from "@/apis/proposals";
import { RPC_ERROR, hasRpcErrorCode } from "@/apis/rpcErrors";
import { NativeSelect } from "@/components/common/NativeSelect";
import { StatusMessage } from "@/components/common/StatusMessage";
import { CourtPickerSheet } from "@/components/proposal/CourtPickerSheet";
import { MyMatchPicker } from "@/components/proposal/MyMatchPicker";
import { BottomCTA } from "@/design-system/BottomCTA";
import { Checkbox } from "@/design-system/Checkbox";
import { DaySelector } from "@/design-system/DaySelector";
import { FilterChip } from "@/design-system/FilterChip";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { Select } from "@/design-system/Select";
import { SelectionChip } from "@/design-system/SelectionChip";
import { TextInputField } from "@/design-system/TextInputField";
import { errorMessage, upcomingSeoulDays } from "@/features/player/format";
import { matchFormatOptions } from "@/features/player/options";
import {
  PLAYER_SOCIAL_PATH,
  PROFILE_SETUP_PATH,
  type ProfileSetupState,
  type SocialToastState,
} from "@/features/player/paths";
import {
  MESSAGE_MAX_LENGTH,
  PROPOSAL_DAYS,
  RECOMMENDED_MESSAGES,
  adjustEndTime,
  endTimeOptions,
  formatFeeInput,
  initialDraft,
  parseFeeInput,
  startTimeOptions,
  timeLabel,
  validateDraft,
  type ProposalDraft,
} from "@/features/proposal/form";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

type ProposeData = {
  me: PlayerProfile | null;
  target: PlayerProfile | null;
  courts: Court[];
  myMatches: MatchCard[];
};

async function loadPropose(
  myUserId: string,
  targetUserId: string,
): Promise<ProposeData> {
  const [me, target, courts, myMatches] = await Promise.all([
    getPlayerProfile(myUserId),
    getPlayerProfile(targetUserId),
    listCourts(),
    listOpenMatches({ hostId: myUserId }),
  ]);
  return { me, target, courts, myMatches };
}

// 경기 제안 시트. 플레이어 카드·프로필의 [경기 제안]에서 들어옵니다.
// 내 프로필이 미완성이면 프로필 완성 화면을 먼저 띄우고, 끝나면 이 화면으로 돌아옵니다.
// 랭킹 매치 상대 찾기에서 들어오면 ?ranking=1이 붙어 '랭킹 매치로 제안'을 켠 채로 엽니다.
export default function ProposeMatchPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { userId: targetUserId = "" } = useParams();
  const { authState } = useAuthContext();
  const myUserId =
    authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(
    myUserId && targetUserId ? `${myUserId}:${targetUserId}` : null,
    () => loadPropose(myUserId, targetUserId),
  );

  const close = () =>
    location.key === "default"
      ? void navigate(PLAYER_SOCIAL_PATH)
      : void navigate(-1);

  if (resource.status === "ready") {
    const { me, target } = resource.data;
    if (!me?.profileCompleted) {
      const state: ProfileSetupState = {
        returnTo: `${location.pathname}${location.search}`,
      };
      return <Navigate to={PROFILE_SETUP_PATH} state={state} replace />;
    }
    if (target && target.userId !== myUserId && target.acceptsProposals) {
      return (
        <ProposeForm
          data={resource.data}
          target={target}
          initialRanking={searchParams.get("ranking") === "1"}
          onClose={close}
        />
      );
    }
  }

  return (
    <PageLayout
      header={<Header variant="sheet" title="경기 제안" onClose={close} />}
    >
      <div className="py-inset-large">
        {resource.status === "loading" && <StatusMessage kind="loading" />}
        {resource.status === "error" && (
          <StatusMessage
            kind="error"
            message={`제안 정보를 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        )}
        {resource.status === "ready" && (
          <StatusMessage
            kind="error"
            message={
              resource.data.target
                ? "이 플레이어는 지금 경기 제안을 받지 않아요."
                : "플레이어를 찾지 못했어요."
            }
          />
        )}
      </div>
    </PageLayout>
  );
}

type ProposeFormProps = {
  data: ProposeData;
  target: PlayerProfile;
  initialRanking: boolean;
  onClose: () => void;
};

function ProposeForm({
  data,
  target,
  initialRanking,
  onClose,
}: ProposeFormProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [now] = useState(() => Date.now());
  const [days] = useState(() =>
    upcomingSeoulDays(PROPOSAL_DAYS, new Date(now)),
  );
  const [draft, setDraft] = useState<ProposalDraft>(() =>
    initialDraft({ date: days[1].id, isRanking: initialRanking }),
  );
  const [courtPickerOpen, setCourtPickerOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const update = (change: Partial<ProposalDraft>) =>
    setDraft((current) => ({ ...current, ...change }));
  const validation = validateDraft(draft, target.userId, now);
  const errors = validation.ok ? {} : validation.errors;
  const selectedDay = days.find((day) => day.id === draft.date) ?? days[0];
  const court = data.courts.find((item) => item.id === draft.courtId);

  async function send() {
    if (!validation.ok) return;
    setSending(true);
    setSendError(null);
    try {
      await sendProposal(validation.input);
      const state: SocialToastState = {
        toast: { message: `${target.nickname}님에게 경기를 제안했어요` },
      };
      void navigate(PLAYER_SOCIAL_PATH, { replace: true, state });
    } catch (error) {
      setSending(false);
      if (hasRpcErrorCode(error, RPC_ERROR.PROFILE_INCOMPLETE)) {
        const state: ProfileSetupState = {
          returnTo: `${location.pathname}${location.search}`,
        };
        void navigate(PROFILE_SETUP_PATH, { state });
        return;
      }
      setSendError(sendErrorMessage(error, target.nickname));
    }
  }

  return (
    <PageLayout
      header={
        <Header
          variant="sheet"
          title={`${target.nickname}님에게 경기 제안`}
          onClose={onClose}
        />
      }
      footer={
        <div className="py-inset-medium">
          {sendError && (
            <p
              role="alert"
              className="typography-caption-r-regular m-0 mx-inset-large mb-inset-small rounded-md bg-system-error px-inset-medium py-inset-small break-keep text-fg-system-error"
            >
              {sendError}
            </p>
          )}
          <BottomCTA
            primaryAction={{
              children: sending ? "보내는 중" : "제안 보내기",
              disabled: !validation.ok || sending,
              onClick: () => void send(),
            }}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-extra-large pt-inset-small pb-inset-extra-large">
        <Field label="어떤 경기로 제안할까요?">
          <div className="flex flex-wrap gap-small">
            <SelectionChip
              label="내가 연 매치에서 고르기"
              selected={draft.mode === "EXISTING_MATCH"}
              onClick={() => update({ mode: "EXISTING_MATCH" })}
            />
            <SelectionChip
              label="새로 입력"
              selected={draft.mode === "NEW_MATCH"}
              onClick={() => update({ mode: "NEW_MATCH" })}
            />
          </div>
        </Field>

        {draft.mode === "EXISTING_MATCH" ? (
          <Field label="내가 연 매치">
            <MyMatchPicker
              matches={data.myMatches}
              selectedId={draft.matchId}
              onSelect={(matchId) => update({ matchId })}
              onSwitchToNew={() => update({ mode: "NEW_MATCH" })}
            />
          </Field>
        ) : (
          <>
            <Field label="일시" error={errors.time}>
              <DaySelector
                monthLabel={`${selectedDay.year}년 ${selectedDay.month}월`}
                days={days.map((day) => ({
                  id: day.id,
                  day: day.day,
                  weekday: day.weekday,
                  today: day.today,
                  accessibleLabel: `${day.month}월 ${day.day}일 ${day.weekday}요일`,
                }))}
                selectedId={draft.date}
                onSelect={(date) => update({ date })}
              />
              <div className="grid grid-cols-2 gap-small">
                <NativeSelect
                  aria-label="시작 시각"
                  value={draft.startTime}
                  options={startTimeOptions.map((time) => ({
                    value: time,
                    label: timeLabel(time, "부터"),
                  }))}
                  onChange={(event) =>
                    update({
                      startTime: event.target.value,
                      endTime: adjustEndTime(event.target.value, draft.endTime),
                    })
                  }
                />
                <NativeSelect
                  aria-label="끝나는 시각"
                  value={draft.endTime}
                  options={endTimeOptions(draft.startTime).map((time) => ({
                    value: time,
                    label: timeLabel(time, "까지"),
                  }))}
                  onChange={(event) => update({ endTime: event.target.value })}
                />
              </div>
            </Field>

            <Field label="코트">
              <Select
                value={court ? `${court.name} · ${court.district}` : ""}
                placeholder="코트를 골라 주세요"
                aria-haspopup="dialog"
                aria-expanded={courtPickerOpen}
                onClick={() => setCourtPickerOpen(true)}
              />
            </Field>

            <Field label="경기 방식">
              <div className="flex flex-wrap gap-small">
                {matchFormatOptions.map((option) => (
                  <SelectionChip
                    key={option.value}
                    label={option.label}
                    selected={draft.format === option.value}
                    onClick={() =>
                      update({
                        format: option.value,
                        isRanking:
                          option.value === "RALLY" ? false : draft.isRanking,
                      })
                    }
                  />
                ))}
              </div>
            </Field>

            <Field label="1인 참가비 (원)" error={errors.fee}>
              <TextInputField
                aria-label="1인 참가비"
                inputMode="numeric"
                placeholder="예: 10,000"
                value={formatFeeInput(draft.fee)}
                onChange={(event) =>
                  update({ fee: parseFeeInput(event.target.value) })
                }
                caption={
                  draft.fee === "0"
                    ? "0원이면 수락하는 즉시 참가가 확정돼요"
                    : undefined
                }
              />
            </Field>
          </>
        )}

        <Field label="한 줄 메시지 (선택)">
          <TextInputField
            aria-label="한 줄 메시지"
            placeholder="상대에게 전할 말을 적어 주세요"
            maxLength={MESSAGE_MAX_LENGTH}
            value={draft.message}
            onChange={(event) => update({ message: event.target.value })}
          />
          <div className="flex flex-wrap gap-small">
            {RECOMMENDED_MESSAGES.map((message) => (
              <FilterChip
                key={message}
                label={message}
                selected={draft.message === message}
                onClick={() => update({ message })}
              />
            ))}
          </div>
        </Field>

        {draft.mode === "NEW_MATCH" && (
          <label
            className={`flex items-center gap-small ${draft.format === "RALLY" ? "cursor-default" : "cursor-pointer"}`}
          >
            <Checkbox
              checked={draft.isRanking}
              disabled={draft.format === "RALLY"}
              onChange={(event) => update({ isRanking: event.target.checked })}
            />
            <span className="typography-label-l-medium text-fg-neutral-default">
              랭킹 매치로 제안
            </span>
            {draft.format === "RALLY" && (
              <span className="typography-caption-r-regular text-fg-neutral-tertiary">
                랠리는 랭킹 매치가 될 수 없어요
              </span>
            )}
          </label>
        )}

        <p className="typography-caption-r-regular m-0 rounded-md bg-neutral-weak p-inset-medium break-keep text-fg-neutral-secondary">
          {target.nickname}님이 수락하면 바로 입금 대기로 넘어가요.
        </p>
      </div>

      <CourtPickerSheet
        open={courtPickerOpen}
        courts={data.courts}
        selectedId={draft.courtId}
        onClose={() => setCourtPickerOpen(false)}
        onSelect={(courtId) => update({ courtId })}
      />
    </PageLayout>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-medium">
      <h2 className="typography-label-r-medium m-0 text-fg-neutral-secondary">
        {label}
      </h2>
      {children}
      {error && (
        <p className="typography-caption-r-regular m-0 break-keep text-fg-system-error">
          {error}
        </p>
      )}
    </section>
  );
}

/** RPC 오류 코드를 사람이 읽는 문구로 바꿉니다. */
function sendErrorMessage(error: unknown, nickname: string) {
  if (hasRpcErrorCode(error, RPC_ERROR.DUPLICATE)) {
    return `${nickname}님에게 이미 응답을 기다리는 제안이 있어요. 응답을 받은 뒤 다시 제안해 주세요`;
  }
  if (hasRpcErrorCode(error, RPC_ERROR.DEADLINE_PASSED)) {
    return "경기 시작 1시간 전까지만 제안할 수 있어요. 더 늦은 시각을 골라 주세요";
  }
  if (hasRpcErrorCode(error, RPC_ERROR.MATCH_FULL)) {
    return "고른 매치의 정원이 이미 찼어요. 다른 매치를 고르거나 새로 입력해 주세요";
  }
  return errorMessage(error);
}
