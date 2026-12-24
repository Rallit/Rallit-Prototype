import type { ReactNode } from "react";
import backIcon from "../../../assets/icons/back.svg";
import closeIcon from "../../../assets/icons/sheet-close.svg";
import { IconButton } from "@/design-system/IconButton";

type MyHeaderProps = {
  title: string;
  /** 왼쪽 버튼: 뒤로 가기(<) 또는 닫기(X) */
  leading: "back" | "close";
  onLeading: () => void;
  /** 오른쪽 끝 버튼(신고, 휴지통) */
  trailing?: ReactNode;
};

// 디자인 시스템 Header(subpage)는 왼쪽이 뒤로 가기뿐이고 오른쪽 아이콘 색을 바꿀 수 없어서,
// 닫기(X)로 시작하는 공개 프로필(MY-01-08)과 휴지통이 있는 계좌 수정(MY-01-07)에서 씁니다.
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
