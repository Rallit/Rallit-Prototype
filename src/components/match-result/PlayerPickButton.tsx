import type { ReactNode } from "react";
import addIcon from "../../../assets/icons/add-strong.svg";

/** 흰 원 안의 + (40px) */
export function AddCircle() {
  return (
    <span
      data-add-player
      className="box-border grid size-10 shrink-0 place-items-center rounded-pill border border-solid border-stroke-neutral-default bg-neutral-default"
    >
      <img src={addIcon} alt="" className="block" />
    </span>
  );
}

type PlayerPickButtonProps = {
  /** 스크린 리더용 이름. 예: "WIN 플레이어 고르기" */
  label: string;
  open: boolean;
  onClick: () => void;
  /** 버튼 왼쪽 위로 뜨는 플레이어 고르기 메뉴 */
  menu?: ReactNode;
};

// 게임 입력 시트에서 플레이어 고르기 메뉴를 여는 + 버튼입니다. 메뉴는 버튼과 같은 부모 안에 둡니다.
export function PlayerPickButton({
  label,
  open,
  onClick,
  menu,
}: PlayerPickButtonProps) {
  return (
    <span className="relative shrink-0">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={onClick}
        className="block cursor-pointer appearance-none rounded-pill border-0 bg-transparent p-0"
      >
        <AddCircle />
      </button>
      {menu}
    </span>
  );
}
