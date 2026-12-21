type SheetTabsProps<T extends string> = {
  label: string;
  tabs: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

// 시트 안의 탭(LNB): 일시 시트의 날짜/시간, 주 활동지역 시트의 즐겨찾기/전체입니다.
// 공용 LnbTabs는 경로(NavLink)로 바뀌어서 시트 안 상태 탭은 따로 둡니다.
// 아래 내용만 바꾸는 보기 전환이라 탭 역할 대신 눌림 상태(aria-pressed)로 알립니다.
export function SheetTabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
}: SheetTabsProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex shrink-0 items-center gap-micro px-inset-large"
    >
      {tabs.map((tab) => {
        const selected = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(tab.value)}
            className={`typography-heading-bold cursor-pointer appearance-none border-0 bg-transparent p-inset-small whitespace-nowrap ${selected ? "text-fg-neutral-default" : "text-fg-neutral-tertiary"}`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
