import { useEffect, useId, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import searchIcon from "../../assets/icons/search.svg";
import { registerCourt } from "@/apis/courts";
import type { CourtPlace } from "@/apis/courts.types";
import { recognizeReservation } from "@/apis/matchCreate";
import type { ReservationScanFailure } from "@/apis/matchCreate.types";
import { AnalyzingDialog } from "@/components/match-create/AnalyzingDialog";
import { BookingDateSheet } from "@/components/match-create/BookingDateSheet";
import { BookingHourSheet } from "@/components/match-create/BookingHourSheet";
import { ChoiceDialog } from "@/components/match-create/ChoiceDialog";
import { CourtSearchSheet } from "@/components/match-create/CourtSearchSheet";
import { ErrorCaption } from "@/components/match-create/ErrorCaption";
import { FormField } from "@/components/match-create/FormField";
import { ReservationEvidence } from "@/components/match-create/ReservationEvidence";
import { BottomCTA } from "@/design-system/BottomCTA";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { Select } from "@/design-system/Select";
import { SelectionChip } from "@/design-system/SelectionChip";
import { TextInputField } from "@/design-system/TextInputField";
import { SERVICE_HOME_PATH } from "@/features/auth/paths";
import {
  clearDraft,
  hasCourtInput,
  isCourtStepComplete,
  isMatchTypeHandled,
  limitCourtNumber,
  MATCH_TYPE_HANDLED_STATE,
  MATCH_TYPE_QUERY,
  saveDraft,
  startDraft,
  wasOpenedFrom,
  type CourtInputMode,
  type CourtStepDraft,
  type MatchCreateDraft,
} from "@/features/match-create/draft";
import { SCAN_FAILURE_CAPTIONS } from "@/features/match-create/scan";
import {
  bookingDateRange,
  checkSchedule,
  defaultEndHour,
  defaultStartHour,
  earliestStartHour,
  endHourLabel,
  endHourRange,
  formatDotDate,
  startHourLabel,
  startHourRange,
  type ScheduleErrors,
} from "@/features/match-create/schedule";
import { MATCH_CREATE_INFO_PATH } from "@/features/match/paths";
import { useAuthContext } from "@/hooks/useAuthContext";
import { useCourtSearch } from "@/hooks/useCourtSearch";

// HOME-03 매치 열기(코트 정보): 예약 내역 스캔 또는 직접 입력으로 코트, 코트 번호, 날짜, 이용 시간을 받습니다.
// 입력값은 sessionStorage에 남겨 새로고침하거나 매치 정보 화면에서 돌아와도 그대로 둡니다.
// 예약 캡처 사진은 미리보기로만 쓰고 저장하거나 서버로 보내지 않습니다.

type OpenSheet = "court" | "date" | "start" | "end" | null;

type Photo = { url: string; failure: ReservationScanFailure | null };

const errorSelectStyle = "[&>button]:border-stroke-system-error";
const errorValueStyle =
  "[&>button]:border-stroke-system-error [&>button]:text-fg-system-error";

/** 들어온 곳으로 돌아갑니다. 바로 열었으면 홈으로 갑니다. */
function historyIndex() {
  const state: unknown = window.history.state;
  if (typeof state === "object" && state !== null && "idx" in state) {
    return typeof state.idx === "number" ? state.idx : 0;
  }
  return 0;
}

export default function MatchCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { authState } = useAuthContext();
  const userId =
    authState.status === "authenticated" ? authState.user.id : null;
  const entryMatchType = searchParams.get(MATCH_TYPE_QUERY);
  const matchTypeHandled = isMatchTypeHandled(location.state);
  const [draft, setDraft] = useState<MatchCreateDraft>(() =>
    startDraft(userId, entryMatchType, matchTypeHandled),
  );
  // 이 화면에서 매치를 이미 열고 뒤로 가기로 돌아온 경우에는 빈 입력 화면 대신 나갑니다.
  const [openedHere] = useState(() => wasOpenedFrom(location.key));
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [scanning, setScanning] = useState(false);
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const [errors, setErrors] = useState<ScheduleErrors>({});
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [bookingRange, setBookingRange] = useState(() => bookingDateRange());
  const scanIdRef = useRef(0);
  const photoUrlRef = useRef<string | null>(null);

  const ids = useId();
  const courtSheetId = `${ids}-court-sheet`;
  const dateSheetId = `${ids}-date-sheet`;
  const startSheetId = `${ids}-start-sheet`;
  const endSheetId = `${ids}-end-sheet`;
  const dateErrorId = `${ids}-date-error`;
  const startErrorId = `${ids}-start-error`;

  const court = draft.court;
  const courtSearch = useCourtSearch(sheet === "court");

  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

  useEffect(() => {
    if (!openedHere) return;
    if (historyIndex() > 0) void navigate(-1);
    else void navigate(SERVICE_HOME_PATH, { replace: true });
  }, [openedHere, navigate]);

  // 매치 유형 쿼리(?matchType=RANKING)는 이 방문에서 한 번만 씁니다. 적용했다고 history state에 남겨 두어
  // 매치 정보에서 돌아왔을 때 사용자가 바꾼 유형을 다시 덮어쓰지 않습니다.
  useEffect(() => {
    if (entryMatchType === null || matchTypeHandled) return;
    void navigate(
      { pathname: location.pathname, search: location.search },
      { replace: true, state: MATCH_TYPE_HANDLED_STATE },
    );
  }, [
    entryMatchType,
    matchTypeHandled,
    location.pathname,
    location.search,
    navigate,
  ]);

  useEffect(
    () => () => {
      scanIdRef.current += 1;
      if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    },
    [],
  );

  function updateCourt(patch: Partial<CourtStepDraft>) {
    setDraft((current) => ({
      ...current,
      court: { ...current.court, ...patch },
    }));
  }

  function selectMode(mode: CourtInputMode) {
    if (court.mode !== mode) updateCourt({ mode });
  }

  function replacePhotoUrl(url: string | null) {
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    photoUrlRef.current = url;
  }

  async function pickPhoto(file: File) {
    const scanId = scanIdRef.current + 1;
    scanIdRef.current = scanId;
    const url = URL.createObjectURL(file);
    replacePhotoUrl(url);
    setPhoto({ url, failure: null });
    setScanning(true);

    let failure: ReservationScanFailure | null = null;
    try {
      const result = await recognizeReservation(file);
      if (scanIdRef.current !== scanId) return;
      if (result.status === "RECOGNIZED") {
        updateCourt({
          scanned: true,
          court: result.court,
          courtNumber: result.courtNumber,
          date: result.date,
          startHour: result.startHour,
          endHour: result.endHour,
        });
        setErrors({});
      } else {
        failure = result.status;
      }
    } catch {
      if (scanIdRef.current !== scanId) return;
      failure = "UNREADABLE";
    }
    if (failure) {
      // 인식하지 못한 캡처로 바꾸면 앞 캡처에서 읽은 값을 비우고 직접 입력하게 합니다(Figma 3463:34096).
      updateCourt({
        scanned: true,
        court: null,
        courtNumber: "",
        date: null,
        startHour: null,
        endHour: null,
      });
      setErrors({});
    }
    setPhoto({ url, failure });
    setScanning(false);
  }

  function removePhoto() {
    scanIdRef.current += 1;
    replacePhotoUrl(null);
    setPhoto(null);
  }

  function selectCourt(selected: CourtPlace) {
    updateCourt({ court: selected });
  }

  function openDateSheet() {
    // 자정을 넘겨 화면을 열어 두었어도 오늘부터 고르게 범위를 새로 계산합니다.
    setBookingRange(bookingDateRange());
    setSheet("date");
  }

  function selectDate(date: string) {
    updateCourt({ date });
    setErrors({});
  }

  function selectStartHour(startHour: number) {
    updateCourt({ startHour });
    setErrors((current) => ({ ...current, start: undefined }));
  }

  function selectEndHour(endHour: number) {
    updateCourt({ endHour });
  }

  function leave() {
    if (historyIndex() > 0) void navigate(-1);
    else void navigate(SERVICE_HOME_PATH, { replace: true });
  }

  function goBack() {
    if (hasCourtInput(court) || photo) {
      setLeaveOpen(true);
      return;
    }
    clearDraft();
    leave();
  }

  function discardAndLeave() {
    removePhoto();
    clearDraft();
    setLeaveOpen(false);
    leave();
  }

  function goNext() {
    // 시간 오류로 시작 시각을 비운 뒤에도 Figma(3610:33924)처럼 [다음]을 눌러 둘 수 있게 두고,
    // 누르면 시작 시각을 다시 고르도록 시트를 엽니다.
    if (errors.start && court.startHour === null) {
      setSheet("start");
      return;
    }
    if (!isCourtStepComplete(court) || court.date === null) return;
    if (court.startHour === null) return;
    const found = checkSchedule(court.date, court.startHour);
    if (found.date) {
      setErrors({ date: found.date });
      return;
    }
    if (found.start) {
      setErrors({ start: found.start });
      // 끝 시각도 지났거나 남은 시작 시각보다 이르면 함께 비워, 시작 시각 휠에 고를 수 있는 시각이 남게 합니다.
      const earliest = earliestStartHour(court.date);
      const keepEnd =
        court.endHour !== null && earliest !== null && court.endHour > earliest;
      updateCourt(
        keepEnd ? { startHour: null } : { startHour: null, endHour: null },
      );
      return;
    }
    setErrors({});
    void navigate(MATCH_CREATE_INFO_PATH, {
      state: { fromCreate: true, createKey: location.key },
    });
  }

  const showEvidence = court.mode === "SCAN";
  const showDetails =
    court.mode === "DIRECT" || (court.mode === "SCAN" && court.scanned);
  const canGoNext =
    !scanning && (isCourtStepComplete(court) || Boolean(errors.start));

  if (openedHere) return null;

  return (
    <PageLayout
      header={<Header variant="subpage" title="매치 열기" onBack={goBack} />}
      footer={
        <div className="pt-inset-medium pb-[max(0px,calc(var(--spacing-padding-medium)-env(safe-area-inset-bottom,0px)))]">
          <BottomCTA
            primaryAction={{
              children: "다음",
              disabled: !canGoNext,
              onClick: goNext,
            }}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-large pt-inset-large-plus pb-extra-large">
        <div className="flex flex-col gap-micro">
          <h2 className="typography-heading-bold m-0 text-fg-neutral-default">
            예약한 코트를 알려주세요
          </h2>
          <p className="typography-body-medium m-0 text-fg-neutral-tertiary">
            경기를 진행할 코트에 대한 정보가 필요해요
          </p>
        </div>

        <div className="flex flex-col gap-extra-large">
          <div className="flex flex-wrap gap-small">
            <SelectionChip
              label="예약 내역 스캔"
              selected={court.mode === "SCAN"}
              onClick={() => selectMode("SCAN")}
            />
            <SelectionChip
              label="직접 입력하기"
              selected={court.mode === "DIRECT"}
              onClick={() => selectMode("DIRECT")}
            />
          </div>

          {showEvidence && (
            <ReservationEvidence
              photoUrl={photo?.url ?? null}
              failureMessage={
                photo?.failure ? SCAN_FAILURE_CAPTIONS[photo.failure] : null
              }
              disabled={scanning}
              onPick={(file) => void pickPhoto(file)}
              onRemove={removePhoto}
            />
          )}

          {showDetails && (
            <div className="flex flex-col gap-extra-large">
              <FormField label="코트" labelId={`${ids}-court-label`}>
                <Select
                  id={`${ids}-court`}
                  value={court.court?.name ?? ""}
                  placeholder="예약한 코트를 선택해주세요"
                  trailingIcon={searchIcon}
                  aria-labelledby={`${ids}-court-label ${ids}-court`}
                  aria-haspopup="dialog"
                  aria-expanded={sheet === "court"}
                  aria-controls={courtSheetId}
                  onClick={() => setSheet("court")}
                />
              </FormField>

              <div className="flex items-start gap-small">
                <FormField
                  label="코트 번호"
                  htmlFor={`${ids}-court-number`}
                  className="w-[120px] shrink-0"
                >
                  <TextInputField
                    id={`${ids}-court-number`}
                    placeholder="번호 입력"
                    autoComplete="off"
                    value={court.courtNumber}
                    onChange={(event) =>
                      updateCourt({
                        courtNumber: limitCourtNumber(event.target.value),
                      })
                    }
                  />
                </FormField>
                <FormField
                  label="날짜"
                  labelId={`${ids}-date-label`}
                  className="flex-1"
                >
                  <Select
                    id={`${ids}-date`}
                    value={court.date ? formatDotDate(court.date) : ""}
                    placeholder={court.mode === "SCAN" ? "언제" : "예약일자"}
                    className={errors.date ? errorValueStyle : undefined}
                    aria-labelledby={`${ids}-date-label ${ids}-date`}
                    aria-haspopup="dialog"
                    aria-expanded={sheet === "date"}
                    aria-controls={dateSheetId}
                    aria-invalid={errors.date ? true : undefined}
                    aria-describedby={errors.date ? dateErrorId : undefined}
                    onClick={openDateSheet}
                  />
                  {errors.date && (
                    <ErrorCaption id={dateErrorId} message={errors.date} />
                  )}
                </FormField>
              </div>

              <FormField label="이용 시간" labelId={`${ids}-time-label`}>
                <div
                  role="group"
                  aria-labelledby={`${ids}-time-label`}
                  className="flex gap-small"
                >
                  <Select
                    id={`${ids}-start`}
                    value={
                      court.startHour === null
                        ? ""
                        : startHourLabel(court.startHour)
                    }
                    placeholder="부터"
                    className={errors.start ? errorSelectStyle : undefined}
                    aria-label={
                      court.startHour === null
                        ? "시작 시각"
                        : `시작 시각 ${startHourLabel(court.startHour)}`
                    }
                    aria-haspopup="dialog"
                    aria-expanded={sheet === "start"}
                    aria-controls={startSheetId}
                    aria-invalid={errors.start ? true : undefined}
                    aria-describedby={errors.start ? startErrorId : undefined}
                    onClick={() => setSheet("start")}
                  />
                  <Select
                    id={`${ids}-end`}
                    value={
                      court.endHour === null ? "" : endHourLabel(court.endHour)
                    }
                    placeholder="까지"
                    aria-label={
                      court.endHour === null
                        ? "끝 시각"
                        : `끝 시각 ${endHourLabel(court.endHour)}`
                    }
                    aria-haspopup="dialog"
                    aria-expanded={sheet === "end"}
                    aria-controls={endSheetId}
                    onClick={() => setSheet("end")}
                  />
                </div>
                {errors.start && (
                  <ErrorCaption id={startErrorId} message={errors.start} />
                )}
              </FormField>
            </div>
          )}
        </div>
      </div>

      <CourtSearchSheet
        id={courtSheetId}
        open={sheet === "court"}
        query={courtSearch.query}
        onQueryChange={courtSearch.setQuery}
        nearby={courtSearch.nearby}
        onRetryNearby={courtSearch.retryNearby}
        search={courtSearch.search}
        onRegister={registerCourt}
        onSelect={selectCourt}
        onDismiss={() => setSheet(null)}
      />
      <BookingDateSheet
        id={dateSheetId}
        open={sheet === "date"}
        value={court.date}
        min={bookingRange.min}
        max={bookingRange.max}
        onConfirm={selectDate}
        onDismiss={() => setSheet(null)}
      />
      <BookingHourSheet
        id={startSheetId}
        open={sheet === "start"}
        title="몇 시부터"
        {...startHourRange(court.endHour)}
        initial={court.startHour ?? defaultStartHour(court.date, court.endHour)}
        onConfirm={selectStartHour}
        onDismiss={() => setSheet(null)}
      />
      <BookingHourSheet
        id={endSheetId}
        open={sheet === "end"}
        title="몇 시까지"
        {...endHourRange(court.startHour)}
        initial={court.endHour ?? defaultEndHour(court.startHour)}
        onConfirm={selectEndHour}
        onDismiss={() => setSheet(null)}
      />

      <AnalyzingDialog open={scanning} />
      <ChoiceDialog
        open={leaveOpen}
        title="매치 개설을 취소하시겠어요?"
        description="매치가 열리지 않고 사라져요"
        cancelLabel="이어쓰기"
        confirmLabel="나가기"
        onCancel={() => setLeaveOpen(false)}
        onConfirm={discardAndLeave}
      />
    </PageLayout>
  );
}
