import { useEffect, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { BottomCTA } from "@/design-system/BottomCTA";
import { PageLayout } from "@/design-system/PageLayout";
import { ProgressBar } from "@/design-system/ProgressBar";
import type { AuthUser } from "@/apis/auth.types";
import { completeOnboarding, NicknameConflictError } from "@/apis/onboarding";
import { OnboardingComplete } from "@/components/intro/OnboardingComplete";
import { BasicProfileStep } from "@/components/onboarding/BasicProfileStep";
import { PreferenceStep } from "@/components/onboarding/PreferenceStep";
import { SkillStep } from "@/components/onboarding/SkillStep";
import { ONBOARDING_PATH, SERVICE_HOME_PATH } from "@/features/auth/paths";
import {
  buildOnboardingRequest,
  buildPreferencesInput,
  defaultNtrp,
  emptyPreferenceDraft,
  isPreferenceReady,
  type BasicProfileDraft,
  type PreferenceDraft,
  type SkillDraft,
} from "@/features/onboarding/form";
import {
  lastOnboardingStep,
  onboardingStepDescription,
  onboardingSteps,
  onboardingStepState,
  readOnboardingStep,
} from "@/features/onboarding/steps";
import { useAuthContext } from "@/hooks/useAuthContext";
import { useOnboardingNickname } from "@/hooks/useOnboardingNickname";
import { useOnboardingProfilePhoto } from "@/hooks/useOnboardingProfilePhoto";

// 온보딩 3단계(Figma ONB-02 기본프로필, ONB-03 실력, ONB-04 선호하는 매칭)와 완료 화면(ONB-04-07)입니다.
// 마지막 단계에서 [완료]를 누르면 선호 조건과 프로필을 저장하고 온보딩 완료로 표시합니다.

export default function OnboardingPage() {
  const { authState, completeLogin } = useAuthContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [defaultNickname] = useState(() =>
    authState.status === "authenticated" ? authState.user.nickname : "",
  );
  const [basicProfile, setBasicProfile] = useState<BasicProfileDraft>(() => ({
    nickname: defaultNickname,
    gender: null,
    ageGroup: null,
  }));
  const [skill, setSkill] = useState<SkillDraft>({
    tennisStart: null,
    ntrp: defaultNtrp,
  });
  const [preferences, setPreferences] =
    useState<PreferenceDraft>(emptyPreferenceDraft);
  const [completedUserId, setCompletedUserId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const submitRequest = useRef<AbortController | null>(null);
  const profilePhoto = useOnboardingProfilePhoto();
  const nickname = useOnboardingNickname(
    basicProfile.nickname,
    defaultNickname,
  );

  useEffect(() => () => submitRequest.current?.abort(), []);

  const basicProfileReady =
    nickname.ready &&
    !profilePhoto.isUploading &&
    Boolean(basicProfile.gender && basicProfile.ageGroup);
  const skillReady = Boolean(skill.tennisStart);
  const preferencesReady = isPreferenceReady(preferences);

  // 새로고침으로 앞 단계 입력값이 사라졌거나 닉네임이 중복이면, 채워야 할 단계로 돌아갑니다.
  const requestedStep = readOnboardingStep(location.state);
  const reachableStep = !basicProfileReady ? 0 : !skillReady ? 1 : 2;
  const stepIndex = Math.min(requestedStep, reachableStep);
  const isLastStep = stepIndex === lastOnboardingStep;

  useEffect(() => {
    if (requestedStep > stepIndex) {
      void navigate(ONBOARDING_PATH, {
        replace: true,
        state: onboardingStepState(stepIndex),
      });
    }
  }, [navigate, requestedStep, stepIndex]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [stepIndex]);

  function updateBasicProfile(value: BasicProfileDraft) {
    if (value.nickname !== basicProfile.nickname) nickname.resetCheck();
    setBasicProfile(value);
  }

  function goNext() {
    void navigate(ONBOARDING_PATH, {
      state: onboardingStepState(stepIndex + 1),
    });
  }

  async function submit() {
    if (authState.status !== "authenticated" || submitRequest.current) return;

    const payload = buildOnboardingRequest(basicProfile, skill);
    const preferencesInput = buildPreferencesInput(preferences);
    if (!payload || !preferencesInput) return;

    const user = authState.user;
    const controller = new AbortController();
    const { signal } = controller;
    submitRequest.current = controller;
    setIsSubmitting(true);
    setSubmitError("");

    function finish(saved: AuthUser) {
      setCompletedUserId(saved.id);
      completeLogin(saved);
      // 단계마다 쌓은 기록을 거슬러 첫 단계 기록으로 돌아갑니다.
      // 완료 화면이 그 자리를 홈으로 바꾸므로, 홈에서 뒤로 가기가 지난 단계에 걸리지 않습니다.
      if (stepIndex > 0) void navigate(-stepIndex);
    }

    try {
      const saved = await completeOnboarding(
        payload,
        preferencesInput,
        user,
        signal,
      );
      if (!signal.aborted) finish(saved);
    } catch (error) {
      if (signal.aborted) return;

      if (error instanceof NicknameConflictError) {
        // 닉네임이 준비되지 않은 상태가 되어 1단계로 돌아갑니다.
        nickname.markDuplicate();
        return;
      }

      console.error(error);
      setSubmitError("온보딩을 저장하지 못했어요. 다시 시도해 주세요.");
    } finally {
      if (submitRequest.current === controller) submitRequest.current = null;
      if (!signal.aborted) setIsSubmitting(false);
    }
  }

  if (
    authState.status === "authenticated" &&
    authState.user.onboardingCompleted
  ) {
    return completedUserId === authState.user.id ? (
      <OnboardingComplete
        onDone={() => void navigate(SERVICE_HOME_PATH, { replace: true })}
      />
    ) : (
      <Navigate to={SERVICE_HOME_PATH} replace />
    );
  }

  const step = onboardingSteps[stepIndex];
  const nextAction = isLastStep
    ? {
        children: isSubmitting ? "저장 중" : "완료",
        disabled: isSubmitting || !preferencesReady,
        onClick: () => void submit(),
      }
    : {
        children: "다음",
        disabled: stepIndex === 0 ? !basicProfileReady : !skillReady,
        onClick: goNext,
      };

  return (
    <PageLayout
      footer={
        <div className="pb-[max(0px,calc(34px-env(safe-area-inset-bottom,0px)))]">
          {stepIndex > 0 ? (
            <BottomCTA
              layout="horizontal"
              primaryAction={nextAction}
              secondaryAction={{
                variant: "tertiary",
                children: "이전",
                disabled: isSubmitting,
                onClick: () => void navigate(-1),
              }}
            />
          ) : (
            <BottomCTA primaryAction={nextAction} />
          )}
        </div>
      }
    >
      <ProgressBar
        currentStep={stepIndex + 1}
        totalSteps={onboardingSteps.length}
        mode="current"
        label="온보딩 진행 단계"
      />

      <section className="mt-extra-large">
        <div role="status">
          <h1 className="typography-title-bold m-0">{step.title}</h1>
          <p className="typography-body-medium m-0 mt-micro text-fg-neutral-tertiary">
            {onboardingStepDescription(stepIndex, basicProfile.nickname)}
          </p>
        </div>
        {stepIndex === 0 && (
          <BasicProfileStep
            value={basicProfile}
            onChange={updateBasicProfile}
            onNicknameBlur={nickname.touch}
            onCheckNickname={nickname.check}
            checkingNickname={nickname.checking}
            nicknameConfirmed={nickname.confirmed}
            nicknameDuplicate={nickname.duplicate}
            photoUrl={profilePhoto.photoUrl}
            uploadingPhoto={profilePhoto.isUploading}
            photoUploadError={profilePhoto.uploadError}
            onSelectPhoto={profilePhoto.selectPhoto}
            nicknameError={nickname.error}
          />
        )}
        {stepIndex === 1 && <SkillStep value={skill} onChange={setSkill} />}
        {isLastStep && (
          <fieldset
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="m-0 min-w-0 border-0 p-0"
          >
            <PreferenceStep
              value={preferences}
              onChange={(value) => {
                setSubmitError("");
                setPreferences(value);
              }}
            />
          </fieldset>
        )}
        {isLastStep && submitError && (
          <p
            role="alert"
            className="typography-body-regular m-0 mb-inset-large text-fg-system-error"
          >
            {submitError}
          </p>
        )}
      </section>
    </PageLayout>
  );
}
