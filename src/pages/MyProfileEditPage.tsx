import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import meatballIcon from "../../assets/icons/meatball.svg";
import type { AuthUser } from "@/apis/auth.types";
import { MyNicknameTakenError, updateMyProfile } from "@/apis/my";
import { getPlayerProfile, savePlayerPreferences } from "@/apis/players";
import type { PlayerProfile } from "@/apis/players.types";
import { StatusMessage } from "@/components/common/StatusMessage";
import { ChipFieldset } from "@/components/my/ChipFieldset";
import { DistrictSheet } from "@/components/my/DistrictSheet";
import { MyHeader } from "@/components/my/MyHeader";
import { ProfilePhotoButton } from "@/components/my/ProfilePhotoButton";
import { TennisStartField } from "@/components/my/TennisStartField";
import { BottomCTA } from "@/design-system/BottomCTA";
import { Checkbox } from "@/design-system/Checkbox";
import { DropdownMenu } from "@/design-system/DropdownMenu";
import { IconButton } from "@/design-system/IconButton";
import { PageLayout } from "@/design-system/PageLayout";
import { Select } from "@/design-system/Select";
import { TextInputField } from "@/design-system/TextInputField";
import {
  ageGroupOptions,
  genderOptions,
  ntrpOptions,
} from "@/features/my/format";
import { MY_PROFILE_PATH } from "@/features/my/paths";
import {
  draftFrom,
  isBasicChanged,
  isPreferencesChanged,
  toPreferencesInput,
  toProfileInput,
  type ProfileEditDraft,
} from "@/features/my/profileForm";
import { nicknameMaxLength } from "@/features/onboarding/form";
import { errorMessage } from "@/features/player/format";
import {
  matchFormatOptions,
  timeSlotOptions,
  toggleValue,
} from "@/features/player/options";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";
import { useOnboardingNickname } from "@/hooks/useOnboardingNickname";

const ntrpChipOptions = ntrpOptions.map((value) => ({ value, label: value }));

// MY-01-03 프로필 수정(3176:35349, 와이어).
// 기본 정보(닉네임·성별·연령대·구력·NTRP)와 선호하는 매치를 고칩니다.
// Figma에 없는 테니스 시작 시기와 NTRP는 공개 프로필에 보이는 값이라 기본 정보에 더했습니다.
export default function MyProfileEditPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authState } = useAuthContext();
  const user = authState.status === "authenticated" ? authState.user : null;
  const userId = user?.id ?? "";
  const [resource, reload] = useAsyncResource(userId || null, () =>
    getPlayerProfile(userId),
  );

  function goBack() {
    void (location.key === "default"
      ? navigate(MY_PROFILE_PATH, { replace: true })
      : navigate(-1));
  }

  if (!user) return null;
  if (resource.status !== "ready") {
    return (
      <PageLayout
        header={
          <MyHeader title="프로필 수정" leading="back" onLeading={goBack} />
        }
      >
        <div className="pt-large">
          {resource.status === "loading" ? (
            <StatusMessage kind="loading" />
          ) : (
            <StatusMessage
              kind="error"
              message={`프로필을 불러오지 못했어요. ${resource.message}`}
              onRetry={reload}
            />
          )}
        </div>
      </PageLayout>
    );
  }
  return <ProfileEditForm user={user} player={resource.data} onDone={goBack} />;
}

type ProfileEditFormProps = {
  user: AuthUser;
  player: PlayerProfile | null;
  onDone: () => void;
};

function ProfileEditForm({ user, player, onDone }: ProfileEditFormProps) {
  const { completeLogin } = useAuthContext();
  // 저장된 값. 기본 정보만 저장되고 선호 조건 저장이 실패하면 기본 정보 쪽만 새 값으로 바꿉니다.
  const [initial, setInitial] = useState(() => draftFrom(user, player));
  const [draft, setDraft] = useState<ProfileEditDraft>(initial);
  const [resetCount, setResetCount] = useState(0);
  const [districtOpen, setDistrictOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const nickname = useOnboardingNickname(draft.nickname, initial.nickname);

  const basicChanged = isBasicChanged(draft, initial);
  const preferencesChanged = isPreferencesChanged(draft, initial);
  const profileInput = toProfileInput(draft);
  const canSave =
    (basicChanged || preferencesChanged) &&
    nickname.ready &&
    profileInput !== null &&
    !saving;

  function update(patch: Partial<ProfileEditDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
    setSaveError("");
  }

  function changeNickname(value: string) {
    if (value !== draft.nickname) nickname.resetCheck();
    update({ nickname: value });
  }

  function reset() {
    nickname.resetCheck();
    setDraft(initial);
    setSaveError("");
    setResetCount((count) => count + 1);
  }

  async function save() {
    if (!canSave || !profileInput) return;
    setSaving(true);
    setSaveError("");
    try {
      if (basicChanged) {
        completeLogin(await updateMyProfile(user, profileInput));
        setInitial((current) => ({
          ...current,
          nickname: draft.nickname,
          gender: draft.gender,
          ageGroup: draft.ageGroup,
          tennisStart: draft.tennisStart,
          ntrp: draft.ntrp,
        }));
      }
      if (preferencesChanged) {
        await savePlayerPreferences(toPreferencesInput(draft), user.id);
      }
      onDone();
    } catch (error) {
      if (error instanceof MyNicknameTakenError) {
        nickname.markDuplicate();
      } else {
        setSaveError(`저장하지 못했어요. ${errorMessage(error)}`);
      }
      setSaving(false);
    }
  }

  const nicknameAccessory = nickname.confirmed
    ? { trailingIcon: "check" as const }
    : nickname.check
      ? {
          trailingAction: {
            label: nickname.checking ? "확인 중" : "중복",
            onClick: () => void nickname.check?.(),
            disabled: nickname.checking,
          },
        }
      : {};

  return (
    <PageLayout
      header={
        <>
          <MyHeader
            title="프로필 수정"
            leading="back"
            onLeading={onDone}
            trailing={
              <IconButton
                aria-label="더보기"
                aria-expanded={menuOpen}
                icon={meatballIcon}
                className="-mr-2.5"
                onClick={() => setMenuOpen((open) => !open)}
              />
            }
          />
          {/* Figma(3176:35349)는 오른쪽 위 메뉴(⋮)만 있고 항목이 없어, 바꾼 값을 처음으로 되돌리는 '초기화'를 둡니다. */}
          <DropdownMenu
            open={menuOpen}
            label="프로필 수정"
            items={[
              {
                label: "초기화",
                onSelect: () => {
                  if (basicChanged || preferencesChanged) reset();
                },
              },
            ]}
            onClose={() => setMenuOpen(false)}
            className="top-[62px] right-unit-24"
          />
        </>
      }
      footer={
        <div className="py-inset-medium">
          {saveError && (
            <p
              role="alert"
              className="typography-caption-r-regular m-0 px-inset-large pb-inset-small text-fg-system-error"
            >
              {saveError}
            </p>
          )}
          <BottomCTA
            primaryAction={{
              children: saving ? "저장 중" : "저장",
              disabled: !canSave,
              onClick: () => void save(),
            }}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-extra-large pt-large pb-extra-large">
        <ProfilePhotoButton key={resetCount} imageSrc={user.profileImageUrl} />

        <section className="flex flex-col gap-large">
          <h2 className="typography-heading-bold m-0 text-fg-neutral-default">
            기본 정보
          </h2>
          <div className="flex flex-col gap-medium">
            <div className="flex items-center justify-between">
              <label
                htmlFor="my-nickname"
                className="typography-label-r-medium text-fg-neutral-secondary"
              >
                닉네임
              </label>
              <span className="typography-caption-r-medium text-fg-neutral-subtle">
                {draft.nickname.length}/{nicknameMaxLength}
              </span>
            </div>
            <TextInputField
              {...nicknameAccessory}
              id="my-nickname"
              value={draft.nickname}
              onChange={(event) => changeNickname(event.currentTarget.value)}
              onBlur={nickname.touch}
              maxLength={nicknameMaxLength}
              placeholder="닉네임을 입력해 주세요"
              error={nickname.error}
              errorAppearance="outline"
            />
          </div>
          <ChipFieldset
            legend="성별"
            options={genderOptions}
            isSelected={(value) => draft.gender === value}
            onToggle={(value) => update({ gender: value })}
          />
          <ChipFieldset
            legend="연령대"
            options={ageGroupOptions}
            isSelected={(value) => draft.ageGroup === value}
            onToggle={(value) => update({ ageGroup: value })}
          />
          <TennisStartField
            value={draft.tennisStart}
            onChange={(tennisStart) => update({ tennisStart })}
          />
          <ChipFieldset
            legend="NTRP"
            options={ntrpChipOptions}
            isSelected={(value) => draft.ntrp === value}
            onToggle={(value) => update({ ntrp: value })}
          />
        </section>

        <section className="flex flex-col gap-large">
          <h2 className="typography-heading-bold m-0 text-fg-neutral-default">
            선호하는 매치
          </h2>
          <ChipFieldset
            legend="선호 매치 유형"
            options={matchFormatOptions}
            isSelected={(value) => draft.preferredFormats.includes(value)}
            onToggle={(value) =>
              update({
                preferredFormats: toggleValue(draft.preferredFormats, value),
              })
            }
          >
            <label className="mt-small flex w-fit cursor-pointer items-center gap-micro">
              <Checkbox
                checked={draft.sameGenderOnly}
                onChange={(event) =>
                  update({ sameGenderOnly: event.currentTarget.checked })
                }
              />
              <span className="typography-label-r-medium text-fg-neutral-secondary">
                동성만
              </span>
            </label>
          </ChipFieldset>
          <div className="flex flex-col gap-medium">
            <p
              id="my-district-label"
              className="typography-label-r-medium m-0 text-fg-neutral-secondary"
            >
              주 활동 지역
            </p>
            {draft.activityDistricts.length === 0 ? (
              <Select
                aria-labelledby="my-district-label"
                aria-haspopup="dialog"
                aria-expanded={districtOpen}
                placeholder="선택해주세요"
                onClick={() => setDistrictOpen(true)}
              />
            ) : (
              <Select
                aria-labelledby="my-district-label"
                aria-haspopup="dialog"
                aria-expanded={districtOpen}
                chipTrigger="dropdown"
                chips={draft.activityDistricts.map((district) => ({
                  id: district,
                  label: district,
                }))}
                onRemove={(district) =>
                  update({
                    activityDistricts: draft.activityDistricts.filter(
                      (value) => value !== district,
                    ),
                  })
                }
                onClick={() => setDistrictOpen(true)}
              />
            )}
          </div>
          <ChipFieldset
            legend="선호 요일 및 시간대"
            options={timeSlotOptions}
            isSelected={(value) => draft.preferredTimeSlots.includes(value)}
            onToggle={(value) =>
              update({
                preferredTimeSlots: toggleValue(
                  draft.preferredTimeSlots,
                  value,
                ),
              })
            }
          />
        </section>
      </div>
      <DistrictSheet
        open={districtOpen}
        selected={draft.activityDistricts}
        onClose={() => setDistrictOpen(false)}
        onChange={(activityDistricts) => update({ activityDistricts })}
      />
    </PageLayout>
  );
}
