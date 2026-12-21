import type { ReactNode } from "react";
import backIcon from "../../../assets/icons/back.svg";
import closeIcon from "../../../assets/icons/sheet-close.svg";
import { IconButton } from "@/design-system/IconButton";

type MyHeaderProps = {
  title: string;
  /** 왼쪽 버튼: 뒤로 가기(<) 또는 닫기(X) */
  leading: "back" | "close";
  onLeading: () => void;
  /** 오른쪽 끝 버튼(신고 아이콘, 초기화 글자 버튼 등) */
  trailing?: ReactNode;
};

// 디자인 시스템 Header(subpage)는 왼쪽이 뒤로 가기뿐이고 오른쪽에 아이콘만 둘 수 있어서,
// 닫기(X)로 시작하는 프로필(MY-01-06)과 오른쪽 '초기화' 글자 버튼이 있는 프로필 수정(MY-01-03)에서 씁니다.
// 모양(높이 56, 좌우 16, 제목 Headline/Bold)은 Header(subpage)와 같습니다.
export function MyHeader({
  title,
  leading,
  onLeading,
  trailing,
}: MyHeaderProps) {
  return (
    <header className="box-border grid h-14 w-full grid-cols-[1fr_auto_1fr] items-center px-inset-large">
      <IconButton
        aria-label={leading === "back" ? "뒤로 가기" : "닫기"}
        icon={leading === "back" ? backIcon : closeIcon}
        onClick={onLeading}
        className="-ml-2.5 justify-self-start"
      />
      <h1 className="typography-headline-bold m-0 truncate px-medium text-center text-fg-neutral-secondary">
        {title}
      </h1>
      <div className="flex justify-end">{trailing}</div>
    </header>
  );
}
