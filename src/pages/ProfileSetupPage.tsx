import { useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import type { MatchFormat } from "@/apis/matches.types";
import { getPlayerProfile, savePlayerProfile } from "@/apis/players";
import type {
  PlayerProfile,
  PlayerProfileInput,
  TimeSlot,
} from "@/apis/players.types";
import { StatusMessage } from "@/components/common/StatusMessage";
import { DistrictPickerSheet } from "@/components/player/DistrictPickerSheet";
import { BottomCTA } from "@/design-system/BottomCTA";
import { Checkbox } from "@/design-system/Checkbox";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { Select } from "@/design-system/Select";
import { SelectionChip } from "@/design-system/SelectionChip";
import { errorMessage } from "@/features/player/format";
import {
  isProfileInputComplete,
  matchFormatOptions,
  timeSlotOptions,
  toggleValue,
} from "@/features/player/options";
import { PLAYER_SOCIAL_PATH, readReturnTo } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

function toInput(profile: PlayerProfile | null): PlayerProfileInput {
  return {
    activityDistricts: profile?.activityDistricts ?? [],
    preferredTimeSlots: profile?.preferredTimeSlots ?? [],
    preferredFormats: profile?.preferredFormats ?? [],
    // 경기 제안 받기는 기본으로 꺼 둡니다(직접 켜기).
    acceptsProposals: profile?.acceptsProposals ?? false,
  };
}

// 프로필 완성하기. 소셜 첫 화면의 배너나, 프로필 없이 [경기 제안]을 눌렀을 때 들어옵니다.
// [경기 제안]에서 왔으면(경로 상태 returnTo) 완료 뒤 제안 시트로 돌아갑니다.
export default function ProfileSetupPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = readReturnTo(location.state);
  const { authState } = useAuthContext();
  const userId = authState.status === "authenticated" ? authState.user.id : "";
  const [resource, reload] = useAsyncResource(userId || null, () =>
    getPlayerProfile(userId),
  );
  const header = (
    <Header
      variant="subpage"
      title="프로필 완성하기"
      tone="strong"
      onBack={() =>
        location.key === "default"
          ? void navigate(PLAYER_SOCIAL_PATH)
          : void navigate(-1)
      }
    />
  );

  if (resource.status === "ready") {
    return (
      <ProfileSetupForm
        header={header}
        profile={resource.data}
        userId={userId}
        onSaved={() =>
          void navigate(returnTo ?? PLAYER_SOCIAL_PATH, { replace: true })
        }
      />
    );
  }

  return (
    <PageLayout header={header}>
      {resource.status === "loading" ? (
        <StatusMessage kind="loading" />
      ) : (
        <div className="py-inset-large">
          <StatusMessage
            kind="error"
            message={`프로필을 불러오지 못했어요. ${resource.message}`}
            onRetry={reload}
          />
        </div>
      )}
    </PageLayout>
  );
}

type ProfileSetupFormProps = {
  header: ReactNode;
  profile: PlayerProfile | null;
  userId: string;
  onSaved: () => void;
};

function ProfileSetupForm({
  header,
  profile,
  userId,
  onSaved,
}: ProfileSetupFormProps) {
  const [input, setInput] = useState(() => toInput(profile));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const complete = isProfileInputComplete(input);

  async function save() {
    setSaving(true);
    setSaveError(null);
    try {
      await savePlayerProfile(input, userId);
      onSaved();
    } catch (error) {
      setSaveError(errorMessage(error));
      setSaving(false);
    }
  }

  return (
    <PageLayout
      header={header}
      footer={
        <div className="py-inset-medium">
          <BottomCTA
            primaryAction={{
              children: saving ? "저장하는 중" : "완료",
              disabled: !complete || saving,
              onClick: () => void save(),
            }}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-extra-large pt-inset-large pb-inset-extra-large">
        <div className="flex flex-col gap-small">
          <h2 className="typography-heading-bold m-0 break-keep whitespace-pre-line text-fg-neutral-default">
            {"다른 플레이어에게 보여줄\n프로필을 채워주세요"}
          </h2>
          <p className="typography-body-regular m-0 text-fg-neutral-tertiary">
            {profile?.ntrp
              ? `온보딩에서 입력한 NTRP ${profile.ntrp}은 그대로 써요`
              : "NTRP는 온보딩에서 입력한 값을 그대로 써요"}
          </p>
        </div>

        <section className="flex flex-col gap-medium">
          <h3 className="typography-label-r-medium m-0 text-fg-neutral-secondary">
            주 활동 지역
          </h3>
          <Select
            value={input.activityDistricts.join(", ")}
            placeholder="활동 지역을 골라 주세요 (최대 3개)"
            aria-haspopup="dialog"
            aria-expanded={pickerOpen}
            onClick={() => setPickerOpen(true)}
          />
        </section>

        <section className="flex flex-col gap-medium">
          <h3 className="typography-label-r-medium m-0 text-fg-neutral-secondary">
            선호 시간대
          </h3>
          <div className="flex flex-wrap gap-small">
            {timeSlotOptions.map((option) => (
              <SelectionChip
                key={option.value}
                label={option.label}
                selected={input.preferredTimeSlots.includes(option.value)}
                onClick={() =>
                  setInput((current) => ({
                    ...current,
                    preferredTimeSlots: toggleValue<TimeSlot>(
                      current.preferredTimeSlots,
                      option.value,
                    ),
                  }))
                }
              />
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-medium">
          <h3 className="typography-label-r-medium m-0 text-fg-neutral-secondary">
            선호 경기 방식
          </h3>
          <div className="flex flex-wrap gap-small">
            {matchFormatOptions.map((option) => (
              <SelectionChip
                key={option.value}
                label={option.label}
                selected={input.preferredFormats.includes(option.value)}
                onClick={() =>
                  setInput((current) => ({
                    ...current,
                    preferredFormats: toggleValue<MatchFormat>(
                      current.preferredFormats,
                      option.value,
                    ),
                  }))
                }
              />
            ))}
          </div>
        </section>

        <label className="flex cursor-pointer flex-col gap-small rounded-lg border border-solid border-stroke-neutral-default p-inset-large">
          <span className="flex items-center gap-small">
            <Checkbox
              checked={input.acceptsProposals}
              onChange={(event) =>
                setInput((current) => ({
                  ...current,
                  acceptsProposals: event.target.checked,
                }))
              }
            />
            <span className="typography-label-l-bold text-fg-neutral-default">
              경기 제안 받기
            </span>
          </span>
          <span className="typography-caption-r-regular break-keep text-fg-neutral-tertiary">
            켜면 소셜 목록에 보이고, 다른 플레이어가 경기를 제안할 수 있어요.
            마이에서 언제든 끌 수 있어요.
          </span>
        </label>

        {saveError && <StatusMessage kind="error" message={saveError} />}
      </div>

      <DistrictPickerSheet
        open={pickerOpen}
        selected={input.activityDistricts}
        onClose={() => setPickerOpen(false)}
        onChange={(districts) =>
          setInput((current) => ({ ...current, activityDistricts: districts }))
        }
      />
    </PageLayout>
  );
}
