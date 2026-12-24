/**
 * 은행 로고 자리(20px). 로고 이미지가 아직 없어 Figma처럼 회색 원으로 둡니다.
 * 은행 고르기에서는 얇은 테두리가 있고(outlined), 환불 계좌 카드에는 없습니다.
 */
export function BankLogo({ outlined = false }: { outlined?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`box-border block size-5 shrink-0 rounded-pill bg-neutral-weak ${outlined ? "border-[0.5px] border-solid border-stroke-neutral-default" : ""}`}
    />
  );
}
