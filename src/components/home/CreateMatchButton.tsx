import addIcon from "../../../assets/icons/fab-add.svg";

type CreateMatchButtonProps = {
  /** 목록을 내리는 중이면 글자를 접고 + 아이콘만 남깁니다. */
  collapsed: boolean;
  onClick: () => void;
};

// 홈의 [매치 열기] 버튼입니다. 모양은 디자인 시스템 FAB과 같고, FAB에는 접히는 움직임이 없어 따로 만들었습니다.
// 글자 칸의 너비를 1fr에서 0fr로 줄여 0.2초 동안 접고 펼칩니다.
export function CreateMatchButton({
  collapsed,
  onClick,
}: CreateMatchButtonProps) {
  return (
    <button
      type="button"
      aria-label="매치 열기"
      onClick={onClick}
      className={`typography-label-l-medium pointer-events-auto box-border inline-grid h-12 shrink-0 cursor-pointer appearance-none items-center rounded-full border-0 bg-neutral-default px-inset-medium py-0 text-fg-accent-default shadow-fab transition-[grid-template-columns] duration-200 ease-out motion-reduce:transition-none ${collapsed ? "grid-cols-[0fr_auto]" : "grid-cols-[1fr_auto]"}`}
    >
      <span
        className={`min-w-0 overflow-hidden whitespace-nowrap transition-opacity duration-200 ease-out motion-reduce:transition-none ${collapsed ? "opacity-0" : "opacity-100"}`}
      >
        <span className="block pr-inset-micro">매치 열기</span>
      </span>
      <img src={addIcon} alt="" className="block" />
    </button>
  );
}
