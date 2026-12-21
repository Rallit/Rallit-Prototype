import { NavLink } from "react-router";

export type LnbTab = {
  label: string;
  to: string;
  /** true면 하위 경로에서는 켜지지 않습니다. */
  end?: boolean;
};

type LnbTabsProps = {
  tabs: LnbTab[];
  ariaLabel: string;
};

// Figma LNB(4182:40072)입니다. 큰 글자 탭으로 같은 탭 안의 화면을 바꿉니다.
export function LnbTabs({ tabs, ariaLabel }: LnbTabsProps) {
  return (
    <nav
      aria-label={ariaLabel}
      className="box-border flex h-14 w-full items-center gap-micro px-inset-large"
    >
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            `typography-title-bold p-inset-small no-underline ${isActive ? "text-fg-neutral-default" : "text-fg-neutral-tertiary"}`
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
