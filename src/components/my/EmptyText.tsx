type EmptyTextProps = {
  /** 줄마다 한 문장. 예: ["아직 참여한 매치가 없어요", "랠릿에서 딱 맞는 매치를 찾아보세요!"] */
  lines: string[];
  /** 기본 높이 120 (MY-01-01 빈 상태) */
  className?: string;
};

// 마이 카드 안의 빈 상태 문구입니다.
export function EmptyText({ lines, className = "h-[120px]" }: EmptyTextProps) {
  return (
    <div className={`flex items-center justify-center ${className}`}>
      <p className="typography-label-r-regular m-0 w-[280px] max-w-full text-center break-keep text-fg-neutral-tertiary">
        {lines.map((line) => (
          <span key={line} className="block">
            {line}
          </span>
        ))}
      </p>
    </div>
  );
}
