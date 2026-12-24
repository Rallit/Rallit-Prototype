import { useEffect, useId, useRef, useState } from "react";
import chevronDownIcon from "../../../assets/icons/chevron-down.svg";
import chevronUpIcon from "../../../assets/icons/chevron-up.svg";
import { Header } from "@/design-system/Header";

// 위치 권한 설정 방법 팝업(HOME-03-06, Figma 4163:34079 모바일 기준 안내)입니다.
// 코트 찾기 시트 위에 한 번 더 어둡게 깔고 띄웁니다. 높이는 400px로 두고 넘치면 팝업 안에서 스크롤합니다.

type GuideSection = {
  /** 기기별로 방법이 다를 때만 붙이는 소제목 */
  os?: string;
  steps: string[];
  /** 순서 아래에 점으로 덧붙이는 안내 */
  note?: string;
};

const GUIDES: { browser: string; sections: GuideSection[] }[] = [
  {
    browser: "Chrome",
    sections: [
      {
        os: "Android",
        steps: [
          "주소창 왼쪽의 사이트 정보 아이콘을 눌러주세요.",
          "권한에서 위치를 허용해 주세요.",
        ],
      },
      {
        os: "iPhone",
        steps: [
          "설정 > 개인정보 보호 및 보안 > 위치 서비스에서 Chrome을 선택해 주세요.",
          "'앱을 사용하는 동안'으로 설정해 주세요.",
        ],
      },
    ],
  },
  {
    browser: "Safari",
    sections: [
      {
        steps: [
          "설정 > 개인정보 보호 및 보안 > 위치 서비스에서 Safari 웹 사이트를 선택해 주세요.",
          "'앱을 사용하는 동안'으로 설정해 주세요.",
        ],
        note: "사이트의 위치 접근을 거부한 경우, Safari 주소창의 페이지 메뉴 > 웹사이트 설정 > 위치에서 '묻기' 또는 '허용'을 선택해 주세요.",
      },
    ],
  },
  {
    browser: "삼성 인터넷",
    sections: [
      {
        steps: [
          "메뉴에서 설정 > 사이트 및 다운로드를 눌러주세요.",
          "사이트 권한에서 위치를 허용해 주세요.",
        ],
      },
    ],
  },
];

function GuideAccordion({
  browser,
  sections,
}: {
  browser: string;
  sections: GuideSection[];
}) {
  const [expanded, setExpanded] = useState(true);
  const detailsId = useId();

  return (
    <div className="flex flex-col gap-micro border-0 border-b border-solid border-stroke-neutral-weak px-inset-large py-inset-medium">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={detailsId}
        onClick={() => setExpanded((value) => !value)}
        className="flex w-full cursor-pointer appearance-none items-center justify-between border-0 bg-transparent p-0 text-start"
      >
        <span className="typography-label-r-medium text-fg-neutral-secondary">
          {browser}
        </span>
        <img
          src={expanded ? chevronUpIcon : chevronDownIcon}
          alt=""
          className="block shrink-0"
        />
      </button>
      {expanded && (
        <div
          id={detailsId}
          className="typography-label-r-regular text-fg-neutral-tertiary"
        >
          {sections.map(({ os, steps, note }) => (
            <div key={steps[0]}>
              {os && <p className="m-0">{os}</p>}
              <ol className="m-0 list-decimal pl-[21px]">
                {steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              {note && (
                <ul className="m-0 list-disc pl-[21px]">
                  <li>{note}</li>
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

type LocationGuideDialogProps = {
  open: boolean;
  onClose: () => void;
};

export function LocationGuideDialog({
  open,
  onClose,
}: LocationGuideDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // React는 cancel 이벤트를 부모 컴포넌트로 올려 보내서, 막지 않으면 뒤의 시트까지 닫힙니다.
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      className="fixed inset-0 m-0 box-border h-dvh max-h-none w-full max-w-none place-items-center overflow-hidden border-0 bg-transparent p-0 open:grid backdrop:bg-transparent"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-layer-overlay"
      />
      {open && (
        <div className="relative box-border flex h-[400px] w-[343px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-lg bg-neutral-default text-fg-neutral-default">
          <div className="shrink-0">
            <Header
              variant="sheet"
              title="위치 권한 설정 방법"
              titleId={titleId}
              onClose={onClose}
            />
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-medium overflow-y-auto pb-inset-extra-large break-keep">
            <p className="typography-label-r-regular m-0 px-inset-large text-fg-neutral-tertiary">
              사용 중인 모바일 브라우저에서 위치 정보 접근을 허용해 주세요.
            </p>
            <div className="flex flex-col">
              {GUIDES.map((guide) => (
                <GuideAccordion key={guide.browser} {...guide} />
              ))}
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
