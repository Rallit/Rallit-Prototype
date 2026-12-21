import closeIcon from "../../../assets/icons/close-strong.svg";
import { IconButton } from "@/design-system/IconButton";

type ProposeHeaderProps = {
  title: string;
  onClose: () => void;
};

// 매치 제안(PLY-02-02, PLY-02-03) 머리줄입니다. 왼쪽 X로 닫고, 제목은 가운데에 둡니다.
export function ProposeHeader({ title, onClose }: ProposeHeaderProps) {
  return (
    <header className="box-border grid h-14 w-full grid-cols-[24px_minmax(0,1fr)_24px] items-center px-inset-large">
      <IconButton
        aria-label="닫기"
        icon={closeIcon}
        onClick={onClose}
        className="-ml-2.5"
      />
      <h1 className="typography-headline-bold m-0 truncate px-medium text-center text-fg-neutral-secondary">
        {title}
      </h1>
    </header>
  );
}
