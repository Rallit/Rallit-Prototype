import { useEffect, useState, type ReactNode } from "react";
import {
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
import { MessagePhraseSheet } from "@/components/proposal/MessagePhraseSheet";
import { MyMatchPicker } from "@/components/proposal/MyMatchPicker";
import { ProposalTargetCard } from "@/components/proposal/ProposalTargetCard";
import { ProposeHeader } from "@/components/proposal/ProposeHeader";
import { ReservationScanField } from "@/components/proposal/ReservationScanField";
import { SlideUpPage } from "@/components/proposal/SlideUpPage";
import { ActionButton } from "@/design-system/ActionButton";
import { BottomCTA } from "@/design-system/BottomCTA";
import { Checkbox } from "@/design-system/Checkbox";
import { DaySelector } from "@/design-system/DaySelector";
import { PageLayout } from "@/design-system/PageLayout";
import { Select } from "@/design-system/Select";
import { SelectionChip } from "@/design-system/SelectionChip";
import { TextInputField } from "@/design-system/TextInputField";
import { errorMessage, upcomingSeoulDays } from "@/features/player/format";
import { matchFormatOptions } from "@/features/player/options";
import {
  PLAYER_SOCIAL_PATH,
  playerProfilePath,
  type SocialToastState,
} from "@/features/player/paths";
import {
  MESSAGE_MAX_LENGTH,
  PROPOSAL_DAYS,
  RECOMMENDED_MESSAGES,
  adjustEndTime,
  endTimeOptions,
  initialDraft,
  parseFeeInput,
  startTimeOptions,
  timeLabel,
  type ProposalDraft,
} from "@/features/proposal/form";
import { careerNtrpLabel, genderAgeLabel } from "@/features/social/format";
import {
  readParentBack,
  readProposeReturn,
  replacedParentBack,
  type BackTarget,
} from "@/features/social/navigation";
import {
  feeInputLabel,
  proposableMatches,
  scanResultTimeLabel,
  validateProposal,
  type ProposalInputMethod,
} from "@/features/social/propose";
import { fakeScanResult, type ScanResult } from "@/features/social/scan";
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

// 매치 제안 (PLY-02-02 내가 연 매치에서 고르기, PLY-02-03 새로 입력)
// 플레이어 찾기, 플레이어 프로필, 랭킹 매치 상대 찾기의 [제안]에서 아래에서 올라오는 전체 화면으로 엽니다.
// 랭킹 매치 상대 찾기에서 들어오면 ?ranking=1이 붙어 '새로 입력'에 '랭킹 매치로 제안'을 켠 채로 엽니다.
// 보내면 들어온 화면(경로 상태 returnTo, 없으면 소셜 첫 화면)으로 돌아가 토스트(PLY-02-04)를 띄웁니다.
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
  const returnTo = readProposeReturn(location.state) ?? PLAYER_SOCIAL_PATH;
  const isFirstEntry = location.key === "default";
  // 보낸 뒤 이 화면 자리를 returnTo 화면으로 바꾸므로, 그 화면의 뒤로 가기를 함께 넘깁니다.
  const returnBack = replacedParentBack(
    readParentBack(location.state),
    isFirstEntry,
  );

  const close = () =>
    isFirstEntry
      ? void navigate(returnTo, { replace: true, state: { back: "home" } })
      : void navigate(-1);

  if (resource.status === "ready") {
    const { me, target } = resource.data;
    if (me && target && target.userId !== myUserId && target.acceptsProposals) {
      return (
        <SlideUpPage>
          <ProposeForm
            data={resource.data}
            me={me}
            target={target}
            initialRanking={searchParams.get("ranking") === "1"}
            returnTo={returnTo}
            returnBack={returnBack}
            onClose={close}
          />
        </SlideUpPage>
      );
    }
  }

  return (
    <SlideUpPage>
      <PageLayout header={<ProposeHeader title="매치 제안" onClose={close} />}>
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
                resource.data.target && resource.data.target.userId !== myUserId
                  ? "이 플레이어는 지금 경기 제안을 받지 않아요."
                  : "플레이어를 찾지 못했어요."
              }
            />
          )}
        </div>
      </PageLayout>
    </SlideUpPage>
  );
}

type ProposeFormProps = {
  data: ProposeData;
  me: PlayerProfile;
  target: PlayerProfile;
  initialRanking: boolean;
  returnTo: string;
  returnBack: BackTarget;
  onClose: () => void;
};

type Scan = { previewUrl: string; result: ScanResult };

function ProposeForm({
  data,
  me,
  target,
  initialRanking,
  returnTo,
  returnBack,
  onClose,
}: ProposeFormProps) {
  const navigate = useNavigate();
  const [now, setNow] = useState(() => Date.now());
  const [days] = useState(() =>
    upcomingSeoulDays(PROPOSAL_DAYS, new Date(now)),
  );
  // 랭킹 상대 찾기에서 들어왔으면 내가 연 랭킹 매치만 고를 수 있습니다.
  const [candidates] = useState(() =>
    proposableMatches(data.myMatches, target.gender, now).filter(
      (match) => !initialRanking || match.matchType === "RANKING",
    ),
  );
  // 내가 연 매치가 있으면 첫 매치를 골라 둔 채로 엽니다(PLY-02-02).
  const [draft, setDraft] = useState<ProposalDraft>(() => ({
    ...initialDraft({ date: days[1].id, isRanking: initialRanking }),
    mode:
      initialRanking || candidates.length === 0
        ? "NEW_MATCH"
        : "EXISTING_MATCH",
    matchId: candidates[0]?.id ?? null,
  }));
  const [method, setMethod] = useState<ProposalInputMethod>("SCAN");
  const [scan, setScan] = useState<Scan | null>(null);
  const [editingFee, setEditingFee] = useState(false);
  const [courtPickerOpen, setCourtPickerOpen] = useState(false);
  const [phraseSheetOpen, setPhraseSheetOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const previewUrl = scan?.previewUrl;
  useEffect(() => {
    // 예약 내역 사진은 이 화면에서 미리 보기만 하고, 바꾸거나 화면을 떠나면 바로 버립니다.
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const update = (change: Partial<ProposalDraft>) =>
    setDraft((current) => ({ ...current, ...change }));
  const isExisting = draft.mode === "EXISTING_MATCH";
  // 내가 연 매치에서 고를 때는 메시지 칸이 없으므로 메시지를 보내지 않습니다(PLY-02-02).
  const sendable = isExisting ? { ...draft, message: "" } : draft;
  const validation = validateProposal(
    sendable,
    method,
    scan !== null,
    target.userId,
    now,
  );
  const errors = validation.ok ? {} : validation.errors;
  const selectedDay = days.find((day) => day.id === draft.date) ?? days[0];
  const court = data.courts.find((item) => item.id === draft.courtId);
  const scannedCourt = scan
    ? data.courts.find((item) => item.id === scan.result.courtId)
    : undefined;

  function applyScan(result: ScanResult) {
    update({
      date: result.date,
      startTime: result.startTime,
      endTime: result.endTime,
      courtId: result.courtId,
    });
  }

  function pickReservation(file: File) {
    const result = fakeScanResult(data.courts, me.activityDistricts);
    if (!result) {
      setSendError("예약 내역에서 코트를 찾지 못했어요. 직접 입력해 주세요");
      return;
    }
    setSendError(null);
    setScan({ previewUrl: URL.createObjectURL(file), result });
    applyScan(result);
  }

  function chooseMethod(next: ProposalInputMethod) {
    setMethod(next);
    // 직접 입력에서 일시·코트를 바꾼 뒤 스캔으로 돌아오면, 화면에 보이는 스캔 결과로 다시 맞춥니다.
    if (next === "SCAN" && scan) applyScan(scan.result);
  }

  async function send() {
    if (!validation.ok || sending) return;
    // 화면을 오래 열어 두었을 수 있어 보내는 시각으로 다시 검사합니다(시작 1시간 전 등).
    const sentAt = Date.now();
    const fresh = validateProposal(
      sendable,
      method,
      scan !== null,
      target.userId,
      sentAt,
    );
    if (!fresh.ok) {
      setNow(sentAt);
      return;
    }
    setSending(true);
    setSendError(null);
    try {
      await sendProposal(fresh.input);
      const state: SocialToastState & { back: BackTarget } = {
        toast: { message: `${target.nickname}님에게 경기를 제안했어요` },
        back: returnBack,
      };
      void navigate(returnTo, { replace: true, state });
    } catch (error) {
      setSending(false);
      setSendError(sendErrorMessage(error));
    }
  }

  return (
    <PageLayout
      header={<ProposeHeader title="매치 제안" onClose={onClose} />}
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
      <div className="flex flex-col gap-extra-large pt-inset-large-plus pb-inset-extra-large">
        <ProposalTargetCard
          nickname={target.nickname}
          careerNtrp={careerNtrpLabel(target.tennisStartedOn, target.ntrp)}
          genderAge={genderAgeLabel(target.gender, target.ageGroup)}
          welcomesInvites={target.acceptsProposals}
          profilePath={playerProfilePath(target.userId)}
        />

        <div className="flex flex-col gap-unit-24">
          <Field label="어떤 경기로 제안할까요?">
            <div className="flex flex-wrap gap-small">
              <SelectionChip
                label="내가 연 매치에서 고르기"
                selected={isExisting}
                onClick={() => update({ mode: "EXISTING_MATCH" })}
              />
              <SelectionChip
                label="새로 입력"
                selected={!isExisting}
                onClick={() => update({ mode: "NEW_MATCH" })}
              />
            </div>
          </Field>

          {isExisting ? (
            <MyMatchPicker
              matches={candidates}
              selectedId={draft.matchId}
              onSelect={(matchId) => update({ matchId })}
              onSwitchToNew={() => update({ mode: "NEW_MATCH" })}
            />
          ) : (
            <>
              <Field label="어떻게 입력할까요">
                <div className="flex flex-wrap gap-small">
                  <SelectionChip
                    label="예약 내역 스캔"
                    selected={method === "SCAN"}
                    onClick={() => chooseMethod("SCAN")}
                  />
                  <SelectionChip
                    label="직접 입력하기"
                    selected={method === "MANUAL"}
                    onClick={() => chooseMethod("MANUAL")}
                  />
                </div>
              </Field>

              {method === "SCAN" ? (
                // Figma는 이 칸만 위로 16px, 아래로 11px 떨어져 있습니다(3156:21931).
                <div className="-mt-unit-8 -mb-[13px] flex flex-col gap-small">
                  <ReservationScanField
                    previewUrl={scan?.previewUrl ?? null}
                    timeLabel={scan ? scanResultTimeLabel(scan.result) : null}
                    courtLabel={scannedCourt?.name ?? null}
                    onPick={pickReservation}
                    onRemove={() => setScan(null)}
                  />
                  {scan && errors.time && <FieldError message={errors.time} />}
                </div>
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
                            endTime: adjustEndTime(
                              event.target.value,
                              draft.endTime,
                            ),
                          })
                        }
                      />
                      <NativeSelect
                        aria-label="끝나는 시각"
                        value={draft.endTime}
                        options={endTimeOptions(draft.startTime).map(
                          (time) => ({
                            value: time,
                            label: timeLabel(time, "까지"),
                          }),
                        )}
                        onChange={(event) =>
                          update({ endTime: event.target.value })
                        }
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
                </>
              )}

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

              <Field label="1인 참가비" error={errors.fee}>
                <TextInputField
                  aria-label="1인 참가비"
                  inputMode="numeric"
                  placeholder="참가비를 적어 주세요"
                  value={feeInputLabel(draft.fee, editingFee)}
                  onFocus={() => setEditingFee(true)}
                  onBlur={() => setEditingFee(false)}
                  onChange={(event) =>
                    update({ fee: parseFeeInput(event.target.value) })
                  }
                />
              </Field>

              <Field label="한 줄 메시지 (선택)">
                <TextInputField
                  aria-label="한 줄 메시지"
                  placeholder="상대에게 전할 말을 적어 주세요"
                  maxLength={MESSAGE_MAX_LENGTH}
                  value={draft.message}
                  onChange={(event) => update({ message: event.target.value })}
                />
                <ActionButton
                  variant="tertiary"
                  aria-haspopup="dialog"
                  onClick={() => setPhraseSheetOpen(true)}
                  className="text-fg-neutral-secondary!"
                >
                  자주 쓰는 문구
                </ActionButton>
              </Field>

              <div className="mt-[19px] flex flex-col gap-micro">
                <label
                  className={`flex w-fit items-center gap-micro ${draft.format === "RALLY" ? "cursor-default" : "cursor-pointer"}`}
                >
                  <Checkbox
                    checked={draft.isRanking}
                    disabled={draft.format === "RALLY"}
                    onChange={(event) =>
                      update({ isRanking: event.target.checked })
                    }
                  />
                  <span className="typography-label-l-medium text-fg-neutral-secondary">
                    랭킹 매치로 제안
                  </span>
                </label>
                {draft.format === "RALLY" && (
                  <p className="typography-caption-r-regular m-0 text-fg-neutral-tertiary">
                    랠리는 랭킹 매치로 제안할 수 없어요
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <CourtPickerSheet
        open={courtPickerOpen}
        courts={data.courts}
        selectedId={draft.courtId}
        onClose={() => setCourtPickerOpen(false)}
        onSelect={(courtId) => update({ courtId })}
      />
      <MessagePhraseSheet
        open={phraseSheetOpen}
        phrases={RECOMMENDED_MESSAGES}
        onSelect={(message) => update({ message })}
        onClose={() => setPhraseSheetOpen(false)}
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
      {error && <FieldError message={error} />}
    </section>
  );
}

function FieldError({ message }: { message: string }) {
  return (
    <p className="typography-caption-r-regular m-0 break-keep text-fg-system-error">
      {message}
    </p>
  );
}

/** RPC 오류 코드를 사람이 읽는 문구로 바꿉니다. */
function sendErrorMessage(error: unknown) {
  if (hasRpcErrorCode(error, RPC_ERROR.DEADLINE_PASSED)) {
    return "경기 시작 1시간 전까지만 제안할 수 있어요. 더 늦은 시각을 골라 주세요";
  }
  if (hasRpcErrorCode(error, RPC_ERROR.MATCH_FULL)) {
    return "고른 매치의 정원이 이미 찼어요. 다른 매치를 고르거나 새로 입력해 주세요";
  }
  return errorMessage(error);
}
