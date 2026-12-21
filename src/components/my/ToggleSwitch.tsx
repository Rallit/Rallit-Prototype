type ToggleSwitchProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** 화면에 보이는 이름 요소의 id */
  labelledBy: string;
  describedBy?: string;
};

// 켜고 끄는 스위치. 디자인 시스템에 스위치가 없어 설정(MY-01-04)의 '경기 제안 받기'에 쓰려고 만들었습니다.
// 켜짐은 선택 칩과 같은 파란색(secondary), 꺼짐은 구분선 색입니다.
export function ToggleSwitch({
  checked,
  onChange,
  disabled = false,
  labelledBy,
  describedBy,
}: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={[
        "relative box-border inline-flex h-[30px] w-[50px] shrink-0 cursor-pointer appearance-none items-center rounded-pill border-0 p-[3px] transition-colors disabled:cursor-default disabled:opacity-50",
        checked ? "bg-secondary-default" : "bg-stroke-neutral-default",
      ].join(" ")}
    >
      <span
        aria-hidden="true"
        className={[
          "block size-6 rounded-pill bg-neutral-default shadow-toast transition-transform",
          checked ? "translate-x-5" : "translate-x-0",
        ].join(" ")}
      />
    </button>
  );
}
