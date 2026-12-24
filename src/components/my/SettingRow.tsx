import forwardIcon from "../../../assets/icons/forward-secondary.svg";

type SettingRowProps = {
  icon: string;
  label: string;
  /** > 아이콘을 붙입니다. (Figma: 문의하기만 없음) */
  showForward?: boolean;
  onClick: () => void;
};

// 설정(MY-01-04)의 한 줄: [아이콘] 이름 ... >
export function SettingRow({
  icon,
  label,
  showForward = false,
  onClick,
}: SettingRowProps) {
  return (
    <button
      type="button"
      className="box-border flex min-h-12 w-full cursor-pointer appearance-none items-center justify-between gap-medium border-0 bg-transparent px-0 py-inset-medium text-left"
      onClick={onClick}
    >
      <span className="flex min-w-0 items-center gap-medium">
        <img src={icon} alt="" className="block size-6 shrink-0" />
        <span className="typography-body-regular truncate text-fg-neutral-default">
          {label}
        </span>
      </span>
      {showForward && (
        <img src={forwardIcon} alt="" className="block size-5 shrink-0" />
      )}
    </button>
  );
}
