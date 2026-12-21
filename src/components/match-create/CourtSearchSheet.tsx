import { useEffect, useId, useState, type FormEvent } from "react";
import courtPlaceholder from "../../../assets/images/court-placeholder.png";
import locationIcon from "../../../assets/icons/location.svg";
import type {
  CourtPlace,
  CourtRegistrationInput,
  GeoPoint,
} from "@/apis/courts.types";
import { NativeSelect } from "@/components/common/NativeSelect";
import { StatusMessage } from "@/components/common/StatusMessage";
import { ActionButton } from "@/design-system/ActionButton";
import { BottomCTA } from "@/design-system/BottomCTA";
import { BottomSheet } from "@/design-system/BottomSheet";
import { SearchField } from "@/design-system/SearchField";
import { TextButton } from "@/design-system/TextButton";
import { TextInputField } from "@/design-system/TextInputField";
import {
  COURT_NAME_MAX_LENGTH,
  COURT_NAME_MIN_LENGTH,
  NEARBY_PAGE_SIZE,
  formatCourtAddress,
} from "@/features/match-create/court";
import { SEOUL_DISTRICTS } from "@/features/player/options";
import { errorMessage } from "@/features/player/format";
import { FormField } from "./FormField";
import { LocationGuideDialog } from "./LocationGuideDialog";

// 코트 찾기 시트(HOME-03-06)입니다. 카카오 로컬 검색 대신 courts 테이블에서 찾습니다.
// 처음에는 브라우저 위치 정보로 가까운 코트를 보여 주고, 위치 권한이 없으면 켜는 법을 안내합니다.
// 찾는 코트가 없으면 이름과 지역을 적어 등록할 수 있습니다.
// 데이터는 화면(page)이 넘겨준 함수로 읽고 씁니다.

export type CourtSearchActions = {
  search: (query: string) => Promise<CourtPlace[]>;
  listNearby: (point: GeoPoint) => Promise<CourtPlace[]>;
  register: (input: CourtRegistrationInput) => Promise<CourtPlace>;
};

type CourtSearchSheetProps = {
  id: string;
  open: boolean;
  actions: CourtSearchActions;
  onSelect: (court: CourtPlace) => void;
  onDismiss: () => void;
};

export function CourtSearchSheet({
  id,
  open,
  actions,
  onSelect,
  onDismiss,
}: CourtSearchSheetProps) {
  return (
    <BottomSheet
      id={id}
      title="코트 찾기"
      open={open}
      onDismiss={onDismiss}
      className="h-[640px] overflow-hidden"
    >
      {(dismiss) =>
        open && (
          <CourtSearchContent
            actions={actions}
            onSelect={(court) => dismiss(() => onSelect(court))}
          />
        )
      }
    </BottomSheet>
  );
}

type NearbyState =
  | { status: "locating" }
  | { status: "denied" }
  | { status: "ready"; courts: CourtPlace[] }
  | { status: "error"; message: string };

type SearchState =
  | { keyword: string; status: "ready"; courts: CourtPlace[] }
  | { keyword: string; status: "error"; message: string };

function CourtSearchContent({
  actions,
  onSelect,
}: {
  actions: CourtSearchActions;
  onSelect: (court: CourtPlace) => void;
}) {
  const nearbyTitleId = useId();
  const [query, setQuery] = useState("");
  const [registering, setRegistering] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [nearby, setNearby] = useState<NearbyState>(() =>
    "geolocation" in navigator ? { status: "locating" } : { status: "denied" },
  );
  const [visibleCount, setVisibleCount] = useState(NEARBY_PAGE_SIZE);
  const [search, setSearch] = useState<SearchState | null>(null);
  const keyword = query.trim();
  const { search: searchCourts, listNearby } = actions;

  useEffect(() => {
    if (!("geolocation" in navigator)) return;
    let ignore = false;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (ignore) return;
        listNearby({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }).then(
          (courts) => {
            if (!ignore) setNearby({ status: "ready", courts });
          },
          (error: unknown) => {
            if (!ignore) {
              setNearby({ status: "error", message: errorMessage(error) });
            }
          },
        );
      },
      () => {
        if (!ignore) setNearby({ status: "denied" });
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
    return () => {
      ignore = true;
    };
  }, [listNearby]);

  useEffect(() => {
    if (!keyword) return;
    let ignore = false;
    const timer = window.setTimeout(() => {
      searchCourts(keyword).then(
        (courts) => {
          if (!ignore) setSearch({ keyword, status: "ready", courts });
        },
        (error: unknown) => {
          if (!ignore) {
            setSearch({
              keyword,
              status: "error",
              message: errorMessage(error),
            });
          }
        },
      );
    }, 250);
    return () => {
      ignore = true;
      window.clearTimeout(timer);
    };
  }, [keyword, searchCourts]);

  if (registering) {
    return (
      <RegisterCourtForm
        initialName={keyword}
        register={actions.register}
        onBack={() => setRegistering(false)}
        onRegistered={onSelect}
      />
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-medium pt-medium">
      <div className="shrink-0 px-inset-large">
        <SearchField
          value={query}
          onValueChange={setQuery}
          placeholder="코트 이름"
          aria-label="코트 이름"
          enterKeyHint="search"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {keyword ? (
          <SearchResults
            keyword={keyword}
            search={search}
            onSelect={onSelect}
            onRegister={() => setRegistering(true)}
          />
        ) : (
          <section
            aria-labelledby={nearbyTitleId}
            className={
              nearby.status === "denied" ? undefined : "flex flex-col gap-small"
            }
          >
            <h3
              id={nearbyTitleId}
              className={`typography-headline-bold m-0 px-inset-large text-fg-neutral-default ${nearby.status === "denied" ? "py-inset-medium" : "py-inset-micro"}`}
            >
              근처에 있는 코트
            </h3>
            {nearby.status === "locating" && <StatusMessage kind="loading" />}
            {nearby.status === "error" && (
              <div className="px-inset-large">
                <StatusMessage kind="error" message={nearby.message} />
              </div>
            )}
            {nearby.status === "denied" && (
              <div className="flex h-[320px] flex-col items-center justify-center gap-medium">
                <p className="typography-body-regular m-0 text-fg-neutral-tertiary">
                  위치 권한이 꺼져 있어요.
                </p>
                <ActionButton
                  variant="tertiary"
                  size="S"
                  onClick={() => setGuideOpen(true)}
                >
                  켜는 법 확인하기
                </ActionButton>
              </div>
            )}
            {nearby.status === "ready" && (
              <>
                <CourtList
                  courts={nearby.courts.slice(0, visibleCount)}
                  onSelect={onSelect}
                />
                {nearby.courts.length > visibleCount && (
                  <div className="flex justify-center">
                    <TextButton
                      label="더보기"
                      onClick={() =>
                        setVisibleCount((count) => count + NEARBY_PAGE_SIZE)
                      }
                    />
                  </div>
                )}
              </>
            )}
          </section>
        )}
      </div>
      <LocationGuideDialog
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
      />
    </div>
  );
}

function SearchResults({
  keyword,
  search,
  onSelect,
  onRegister,
}: {
  keyword: string;
  search: SearchState | null;
  onSelect: (court: CourtPlace) => void;
  onRegister: () => void;
}) {
  if (search === null) return <StatusMessage kind="loading" />;
  const stale = search.keyword !== keyword;

  if (search.status === "error") {
    return stale ? (
      <StatusMessage kind="loading" />
    ) : (
      <div className="px-inset-large">
        <StatusMessage kind="error" message={search.message} />
      </div>
    );
  }

  if (search.courts.length === 0) {
    if (stale) return <StatusMessage kind="loading" />;
    return (
      <div className="flex flex-col items-center gap-medium py-inset-extra-large">
        <p className="typography-body-regular m-0 text-fg-neutral-tertiary">
          검색 결과가 없어요.
        </p>
        <ActionButton variant="tertiary" size="S" onClick={onRegister}>
          직접 등록하기
        </ActionButton>
      </div>
    );
  }

  return (
    <div aria-busy={stale}>
      <CourtList courts={search.courts} onSelect={onSelect} />
    </div>
  );
}

function CourtList({
  courts,
  onSelect,
}: {
  courts: CourtPlace[];
  onSelect: (court: CourtPlace) => void;
}) {
  if (courts.length === 0) {
    return (
      <p className="typography-body-regular m-0 py-inset-extra-large text-center text-fg-neutral-tertiary">
        근처에 있는 코트가 없어요.
      </p>
    );
  }

  return (
    <ul className="m-0 list-none p-0">
      {courts.map((court) => (
        <li key={court.id}>
          <button
            type="button"
            onClick={() => onSelect(court)}
            className="flex w-full cursor-pointer appearance-none items-center gap-medium border-0 bg-transparent px-inset-large py-inset-medium text-start active:bg-state-pressed"
          >
            <img
              src={courtPlaceholder}
              alt=""
              className="box-border block size-[60px] shrink-0 rounded-sm border border-solid border-stroke-neutral-weak object-cover"
            />
            <span className="flex min-w-0 flex-1 flex-col gap-micro">
              <span className="typography-body-medium truncate text-fg-neutral-default">
                {court.name}
              </span>
              <span className="flex min-w-0 items-center gap-micro">
                <img src={locationIcon} alt="" className="block shrink-0" />
                <span className="typography-label-r-regular truncate text-fg-neutral-secondary">
                  {formatCourtAddress(court)}
                </span>
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const districtOptions = SEOUL_DISTRICTS.map((district) => ({
  value: district,
  label: district,
}));

function RegisterCourtForm({
  initialName,
  register,
  onBack,
  onRegistered,
}: {
  initialName: string;
  register: CourtSearchActions["register"];
  onBack: () => void;
  onRegistered: (court: CourtPlace) => void;
}) {
  const nameId = useId();
  const districtId = useId();
  const [name, setName] = useState(initialName.slice(0, COURT_NAME_MAX_LENGTH));
  const [district, setDistrict] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = name.trim();
  const canSubmit =
    trimmed.length >= COURT_NAME_MIN_LENGTH && district !== "" && !submitting;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const court = await register({ name: trimmed, district });
      onRegistered(court);
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="flex min-h-0 flex-1 flex-col"
      aria-label="코트 등록"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-extra-large overflow-y-auto px-inset-large pt-inset-small pb-inset-large">
        <p className="typography-body-regular m-0 text-fg-neutral-tertiary">
          찾는 코트가 없으면 이름과 지역을 알려주세요.
        </p>
        <FormField label="코트 이름" htmlFor={nameId}>
          <TextInputField
            id={nameId}
            value={name}
            onChange={(event) =>
              setName(event.currentTarget.value.slice(0, COURT_NAME_MAX_LENGTH))
            }
            placeholder="코트 이름을 입력해주세요"
            maxLength={COURT_NAME_MAX_LENGTH}
            error={error ?? undefined}
          />
        </FormField>
        <FormField label="지역" htmlFor={districtId}>
          <NativeSelect
            id={districtId}
            required
            className="[&>select:invalid]:text-fg-neutral-subtle [&>select>option]:text-fg-neutral-default"
            value={district}
            onChange={(event) => setDistrict(event.currentTarget.value)}
            options={[
              { value: "", label: "자치구를 선택해주세요" },
              ...districtOptions,
            ]}
          />
        </FormField>
      </div>
      <BottomCTA
        layout="horizontal"
        secondaryAction={{
          variant: "tertiary",
          children: "이전",
          onClick: onBack,
          disabled: submitting,
        }}
        primaryAction={{
          type: "submit",
          children: "등록하기",
          disabled: !canSubmit,
        }}
      />
    </form>
  );
}
