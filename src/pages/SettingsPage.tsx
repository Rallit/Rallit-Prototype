import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import accountIcon from "../../assets/icons/account.svg";
import chatIcon from "../../assets/icons/chat.svg";
import infoIcon from "../../assets/icons/info-large.svg";
import notificationIcon from "../../assets/icons/notification.svg";
import tennisIcon from "../../assets/icons/tennis-active.svg";
import { getMyAccount, setAcceptsProposals } from "@/apis/my";
import { getPlayerProfile } from "@/apis/players";
import { PageToast, type PageToastState } from "@/components/common/PageToast";
import { StatusMessage } from "@/components/common/StatusMessage";
import { GuideItem, GuideSheet } from "@/components/my/GuideSheet";
import { SettingRow } from "@/components/my/SettingRow";
import { ToggleSwitch } from "@/components/my/ToggleSwitch";
import { Dialog } from "@/design-system/Dialog";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { TextButton } from "@/design-system/TextButton";
import { LANDING_PATH } from "@/features/auth/paths";
import { formatDotDate, socialProviderLabels } from "@/features/my/format";
import { errorMessage } from "@/features/player/format";
import { MY_PATH } from "@/features/player/paths";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

type SheetName = "account" | "notification" | "contact" | "guide";

// MY-01-04 설정(3285:36089).
// Figma의 네 줄(내 계정, 알림 설정, 문의하기, 이용안내)과 로그아웃에 '경기 제안 받기' 스위치를 더했습니다(회의 결정 4).
// 하위 화면 Figma가 없어 각 줄은 시트로 엽니다. 회원 탈퇴는 실제로 지우지 않고 안내만 합니다.
export default function SettingsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authState, logout, isLoggingOut } = useAuthContext();
  const userId =
    authState.status === "authenticated" ? authState.user.id : null;
  const [player, reloadPlayer] = useAsyncResource(userId, () =>
    getPlayerProfile(userId ?? ""),
  );
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const [account, reloadAccount] = useAsyncResource(
    sheet === "account" ? "account" : null,
    getMyAccount,
  );
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [toast, setToast] = useState<PageToastState>(null);
  const [pendingAccepts, setPendingAccepts] = useState<boolean | null>(null);
  const [savedAccepts, setSavedAccepts] = useState<boolean | null>(null);

  const accepts =
    pendingAccepts ??
    savedAccepts ??
    (player.status === "ready"
      ? (player.data?.acceptsProposals ?? false)
      : false);

  async function changeAccepts(next: boolean) {
    if (!userId || pendingAccepts !== null) return;
    setPendingAccepts(next);
    try {
      const saved = await setAcceptsProposals(next, userId);
      setSavedAccepts(saved);
      setToast({
        message: saved ? "경기 제안을 받아요" : "경기 제안을 받지 않아요",
      });
    } catch (error) {
      setToast({
        message: `바꾸지 못했어요. ${errorMessage(error)}`,
        error: true,
      });
    } finally {
      setPendingAccepts(null);
    }
  }

  async function handleLogout() {
    await logout();
    void navigate(LANDING_PATH, { replace: true });
  }

  const closeSheet = () => setSheet(null);

  return (
    <PageLayout
      header={
        <Header
          variant="subpage"
          title="설정"
          onBack={() =>
            void (location.key === "default" ? navigate(MY_PATH) : navigate(-1))
          }
        />
      }
    >
      <div className="flex flex-col gap-small pt-large pb-extra-large">
        <SettingRow
          icon={accountIcon}
          label="내 계정"
          showForward
          onClick={() => setSheet("account")}
        />
        <SettingRow
          icon={notificationIcon}
          label="알림 설정"
          showForward
          onClick={() => setSheet("notification")}
        />
        <SettingRow
          icon={tennisIcon}
          label="경기 제안 받기"
          labelId="accepts-proposals-label"
          description="켜 두면 다른 플레이어가 나에게 매치를 제안할 수 있어요"
          descriptionId="accepts-proposals-description"
          trailing={
            player.status === "error" ? (
              <TextButton label="다시 시도" onClick={reloadPlayer} />
            ) : (
              <ToggleSwitch
                checked={accepts}
                disabled={player.status !== "ready" || pendingAccepts !== null}
                labelledBy="accepts-proposals-label"
                describedBy="accepts-proposals-description"
                onChange={(next) => void changeAccepts(next)}
              />
            )
          }
        />
        <SettingRow
          icon={chatIcon}
          label="문의하기"
          onClick={() => setSheet("contact")}
        />
        <SettingRow
          icon={infoIcon}
          label="이용안내"
          showForward
          onClick={() => setSheet("guide")}
        />
        <TextButton
          label={isLoggingOut ? "로그아웃 중" : "로그아웃"}
          disabled={isLoggingOut}
          className="text-fg-accent-default!"
          onClick={() => void handleLogout()}
        />
      </div>

      <GuideSheet
        id="settings-account"
        title="내 계정"
        open={sheet === "account"}
        onClose={closeSheet}
      >
        {account.status === "loading" && <StatusMessage kind="loading" />}
        {account.status === "error" && (
          <StatusMessage
            kind="error"
            message={`계정 정보를 불러오지 못했어요. ${account.message}`}
            onRetry={reloadAccount}
          />
        )}
        {account.status === "ready" && (
          <dl className="m-0 flex flex-col gap-medium">
            <AccountLine
              label="로그인 방법"
              value={
                account.data.provider
                  ? socialProviderLabels[account.data.provider]
                  : "-"
              }
            />
            <AccountLine label="이메일" value={account.data.email ?? "-"} />
            <AccountLine
              label="가입일"
              value={
                account.data.createdAt
                  ? formatDotDate(account.data.createdAt)
                  : "-"
              }
            />
          </dl>
        )}
        <TextButton
          label="회원 탈퇴"
          className="self-start"
          onClick={() => setWithdrawOpen(true)}
        />
      </GuideSheet>

      <GuideSheet
        id="settings-notification"
        title="알림 설정"
        open={sheet === "notification"}
        onClose={closeSheet}
      >
        <GuideItem title="앱 안 알림">
          매치 신청, 수락, 경기 제안, 결과 입력 알림은 랠릿 안의 알림 목록에서
          볼 수 있어요.
        </GuideItem>
        <GuideItem title="휴대폰 알림">
          베타 기간에는 휴대폰 푸시 알림, 문자, 카카오 알림톡을 보내지 않아요.
        </GuideItem>
      </GuideSheet>

      <GuideSheet
        id="settings-contact"
        title="문의하기"
        open={sheet === "contact"}
        onClose={closeSheet}
      >
        <GuideItem title="베타 테스트 문의">
          불편한 점이나 궁금한 점은 베타 참여 안내를 받은 연락 창구로 알려
          주세요. 운영진이 확인하고 답해 드려요.
        </GuideItem>
      </GuideSheet>

      <GuideSheet
        id="settings-guide"
        title="이용안내"
        open={sheet === "guide"}
        onClose={closeSheet}
      >
        <GuideItem title="매치 확정">
          공개 모집 매치는 호스트가 신청을 수락하면 확정돼요. 경기 제안은 상대가
          수락하면 확정돼요.
        </GuideItem>
        <GuideItem title="결과 입력">
          랭킹 매치가 끝나면 참가자 누구나 72시간 안에 결과를 입력하고 고칠 수
          있어요. 72시간이 지나면 마지막 결과로 자동 확정돼요.
        </GuideItem>
        <GuideItem title="랭킹 포인트">
          승 4P · 무 2P · 패 1P · 노쇼·기권 -3P예요. 보너스 포인트는 없어요.
        </GuideItem>
        <GuideItem title="프로필 사진">
          프로필 사진은 화면에서만 바꿔 볼 수 있고 저장하지 않아요.
        </GuideItem>
        <GuideItem title="알림">
          알림은 랠릿 안의 알림 목록에서만 볼 수 있어요.
        </GuideItem>
      </GuideSheet>

      <Dialog
        open={withdrawOpen}
        title="회원 탈퇴는 운영진이 도와드려요"
        description="베타 참여 안내를 받은 연락 창구로 요청하면 계정과 기록을 지워 드려요."
        confirmLabel="확인"
        cancelLabel="닫기"
        onConfirm={() => setWithdrawOpen(false)}
        onCancel={() => setWithdrawOpen(false)}
      />
      <PageToast toast={toast} onDismiss={() => setToast(null)} bottom="page" />
    </PageLayout>
  );
}

function AccountLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-medium">
      <dt className="typography-label-r-regular text-fg-neutral-tertiary">
        {label}
      </dt>
      <dd className="typography-body-medium m-0 min-w-0 truncate text-fg-neutral-default">
        {value}
      </dd>
    </div>
  );
}
