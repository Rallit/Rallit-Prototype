import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import trashIcon from "../../assets/icons/trash.svg";
import {
  clearMyRefundAccount,
  getMyRefundAccount,
  saveMyRefundAccount,
} from "@/apis/refunds";
import type { RefundAccount } from "@/apis/refunds.types";
import { SelectionMenu } from "@/components/common/SelectionMenu";
import { BankLogo } from "@/components/my/BankLogo";
import { MyHeader } from "@/components/my/MyHeader";
import { BottomCTA } from "@/design-system/BottomCTA";
import { Dialog } from "@/design-system/Dialog";
import { IconButton } from "@/design-system/IconButton";
import { PageLayout } from "@/design-system/PageLayout";
import { Select } from "@/design-system/Select";
import { TextInputField } from "@/design-system/TextInputField";
import { MY_REFUNDS_PATH } from "@/features/my/paths";
import {
  refundBankLabel,
  refundBankOptions,
  toAccountNumber,
  toRefundAccount,
  type RefundAccountDraft,
} from "@/features/my/refund";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

const labelStyle = "typography-label-r-medium m-0 text-fg-neutral-secondary";

const bankMenuOptions = refundBankOptions.map((option) => ({
  ...option,
  leading: <BankLogo outlined />,
}));

// MY-01-07 계좌 수정(4592:47406), 삭제 확인(4592:47577), 은행 메뉴(4592:47767).
// 예금주·은행·계좌번호는 앱을 연 동안만 기억하고 어디에도 저장하지 않습니다(apis/refunds.ts).
export default function RefundAccountPage() {
  const { authState } = useAuthContext();
  const userId =
    authState.status === "authenticated" ? authState.user.id : null;
  const [resource] = useAsyncResource(userId, () =>
    getMyRefundAccount(userId ?? ""),
  );

  if (!userId || resource.status !== "ready") return null;
  return <RefundAccountForm userId={userId} saved={resource.data} />;
}

type RefundAccountFormProps = {
  userId: string;
  saved: RefundAccount | null;
};

function RefundAccountForm({ userId, saved }: RefundAccountFormProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [draft, setDraft] = useState<RefundAccountDraft>({
    holder: saved?.holder ?? "",
    bank: saved?.bank ?? null,
    accountNumber: saved?.accountNumber ?? "",
  });
  const [bankOpen, setBankOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const bankButtonRef = useRef<HTMLButtonElement>(null);
  const account = toRefundAccount(draft);
  const isBlank = !draft.holder && !draft.bank && !draft.accountNumber;

  function update(patch: Partial<RefundAccountDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function goBack() {
    void (location.key === "default"
      ? navigate(MY_REFUNDS_PATH, { replace: true })
      : navigate(-1));
  }

  function closeBankMenu() {
    setBankOpen(false);
    bankButtonRef.current?.focus();
  }

  async function save() {
    if (!account) return;
    await saveMyRefundAccount(userId, account);
    goBack();
  }

  return (
    <PageLayout
      header={
        <MyHeader
          title="계좌 수정"
          leading="back"
          onLeading={goBack}
          trailing={
            <IconButton
              aria-label="계좌 삭제"
              icon={trashIcon}
              iconColor="var(--fg-neutral-secondary)"
              className="-mr-2.5"
              disabled={!saved && isBlank}
              onClick={() => setDeleteOpen(true)}
            />
          }
        />
      }
      footer={
        <div className="py-inset-medium">
          <BottomCTA
            primaryAction={{
              children: "저장",
              disabled: !account,
              onClick: () => void save(),
            }}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-extra-large pt-extra-large pb-extra-large">
        <div className="flex flex-col gap-small">
          <label htmlFor="refund-holder" className={labelStyle}>
            예금주
          </label>
          <TextInputField
            id="refund-holder"
            autoComplete="off"
            maxLength={20}
            placeholder="예금주명을 입력해 주세요"
            value={draft.holder}
            onChange={(event) => update({ holder: event.currentTarget.value })}
          />
        </div>
        <div className="flex flex-col gap-small">
          <p id="refund-bank-label" className={labelStyle}>
            은행
          </p>
          <div className="relative">
            <Select
              ref={bankButtonRef}
              aria-labelledby="refund-bank-label"
              aria-haspopup="menu"
              aria-expanded={bankOpen}
              placeholder="선택해주세요"
              value={draft.bank ? refundBankLabel(draft.bank) : undefined}
              onClick={() => setBankOpen((open) => !open)}
            />
            {bankOpen && (
              <SelectionMenu
                label="은행"
                options={bankMenuOptions}
                value={draft.bank}
                className="top-full left-0 mt-unit-4 w-40"
                onSelect={(bank) => {
                  update({ bank });
                  closeBankMenu();
                }}
                onClose={closeBankMenu}
              />
            )}
          </div>
        </div>
        <div className="flex flex-col gap-small">
          <label htmlFor="refund-account-number" className={labelStyle}>
            계좌번호
          </label>
          <TextInputField
            id="refund-account-number"
            autoComplete="off"
            inputMode="numeric"
            placeholder="정확한 번호를 입력해 주세요"
            value={draft.accountNumber}
            onChange={(event) =>
              update({
                accountNumber: toAccountNumber(event.currentTarget.value),
              })
            }
            caption="베타 기간에는 계좌를 저장하지 않아요. 앱을 새로고침하면 지워져요."
          />
        </div>
      </div>
      <Dialog
        open={deleteOpen}
        title="이 계좌를 삭제할까요?"
        description="매치를 위해서는 계좌 정보가 필요해요."
        confirmLabel="삭제하기"
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => {
          clearMyRefundAccount();
          goBack();
        }}
      />
    </PageLayout>
  );
}
