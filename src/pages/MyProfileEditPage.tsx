import { useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import type { AuthUser } from "@/apis/auth.types";
import { MyNicknameTakenError, updateMyProfile } from "@/apis/my";
import { getPlayerProfile, savePlayerPreferences } from "@/apis/players";
import type { PlayerProfile } from "@/apis/players.types";
import { StatusMessage } from "@/components/common/StatusMessage";
import { ChipFieldset } from "@/components/my/ChipFieldset";
import { DistrictSheet } from "@/components/my/DistrictSheet";
import { ProfilePhotoButton } from "@/components/my/ProfilePhotoButton";
import { TennisStartField } from "@/components/my/TennisStartField";
import { BottomCTA } from "@/design-system/BottomCTA";
import { Checkbox } from "@/design-system/Checkbox";
import { Dialog } from "@/design-system/Dialog";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { Select } from "@/design-system/Select";
import { TextInputField } from "@/design-system/TextInputField";
import {
  ageGroupOptions,
  genderOptions,
  ntrpOptions,
} from "@/features/my/format";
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
import { MY_PATH } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { useOnboardingNickname } from "@/hooks/useOnboardingNickname";

const ntrpChipOptions = ntrpOptions.map((value) => ({ value, label: value }));

// Figma처럼 첫 문장 뒤에서 줄이 바뀌게 "수정을 취소하고"를 붙여 둡니다(줄바꿈 없는 공백).
const leaveTitle =
  "작성 중인 내용이 있어요. 수정을\u00a0취소하고 나가시겠어요?";

// MY-01-03 프로필 수정(3176:35349), 나가기 확인(4592:47093).
// 기본 정보(닉네임·성별·연령대·구력·NTRP), 매치 제안 받기, 선호 정보를 고칩니다.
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
      ? navigate(MY_PATH, { replace: true })
      : navigate(-1));
  }

  if (!user) return null;
  if (resource.status !== "ready") {
    return (
      <PageLayout
        header={
          <Header variant="subpage" title="프로필 수정" onBack={goBack} />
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
  const [districtOpen, setDistrictOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const nickname = useOnboardingNickname(draft.nickname, initial.nickname);

  const basicChanged = isBasicChanged(draft, initial);
  const preferencesChanged = isPreferencesChanged(draft, initial);
  const guard = useLeaveGuard(
    basicChanged || preferencesChanged,
    saving,
    onDone,
  );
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
      guard.leave();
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
        <Header
          variant="subpage"
          title="프로필 수정"
          onBack={guard.requestLeave}
        />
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
              children: saving ? "적용 중" : "적용하기",
              disabled: !canSave,
              onClick: () => void save(),
            }}
          />
        </div>
      }
    >
      <div
        inert={saving}
        className="flex flex-col gap-extra-large pt-7 pb-extra-large"
      >
        <div className="flex flex-col gap-large">
          <ProfilePhotoButton imageSrc={user.profileImageUrl} />
          <FieldGroup title="기본 정보">
            <div className="flex flex-col gap-small">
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
              size="S"
              options={genderOptions}
              isSelected={(value) => draft.gender === value}
              onToggle={(value) => update({ gender: value })}
            />
            <ChipFieldset
              legend="연령대"
              size="S"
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
              size="S"
              options={ntrpChipOptions}
              isSelected={(value) => draft.ntrp === value}
              onToggle={(value) => update({ ntrp: value })}
            />
          </FieldGroup>
        </div>

        <div className="rounded-lg bg-neutral-weak px-inset-large py-inset-medium">
          <label className="flex w-fit cursor-pointer items-center gap-small">
            <span className="typography-body-medium text-fg-neutral-strong">
              매치 제안 받기
            </span>
            <Checkbox
              aria-describedby="my-proposal-description"
              checked={draft.acceptsProposals}
              onChange={(event) =>
                update({ acceptsProposals: event.currentTarget.checked })
              }
            />
          </label>
          <p
            id="my-proposal-description"
            className="typography-caption-r-regular m-0 break-keep text-fg-neutral-tertiary"
          >
            다른 플레이어의 목록에 노출되어 더 빠른 매치 성사가 가능해요.
          </p>
        </div>

        <FieldGroup title="선호 정보">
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
            <label className="mt-medium flex w-fit cursor-pointer items-center gap-micro">
              <Checkbox
                checked={draft.sameGenderOnly}
                onChange={(event) =>
                  update({ sameGenderOnly: event.currentTarget.checked })
                }
              />
              <span className="typography-label-l-medium text-fg-neutral-secondary">
                동성만
              </span>
            </label>
          </ChipFieldset>
          <div className="flex flex-col gap-small">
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
        </FieldGroup>
      </div>
      <DistrictSheet
        open={districtOpen}
        selected={draft.activityDistricts}
        onClose={() => setDistrictOpen(false)}
        onChange={(activityDistricts) => update({ activityDistricts })}
      />
      <Dialog
        open={guard.asking}
        title={leaveTitle}
        description="편집하신 내용이 적용되지 않아요."
        cancelLabel="계속 작성하기"
        confirmLabel="나가기"
        onCancel={guard.stay}
        onConfirm={guard.leave}
      />
    </PageLayout>
  );
}

/** 작은 회색 제목이 붙은 입력칸 묶음: 기본 정보, 선호 정보 */
function FieldGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-medium">
      <h2 className="typography-label-r-regular m-0 text-fg-neutral-subtle">
        {title}
      </h2>
      <div className="flex flex-col gap-large">{children}</div>
    </section>
  );
}
