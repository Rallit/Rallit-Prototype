import { Navigate, useParams } from "react-router";
import { resultInputPath } from "@/features/match/paths";

// 이전 방식의 결과 수정 요청 화면입니다. 결과를 게임 목록으로 기록하게 바뀌어
// 같은 경기의 결과 기록 화면(MCH-05-01)으로 보냅니다. 알림이나 예전 링크로 들어와도 길을 잃지 않게 경로는 남겨 둡니다.
export default function ResultCorrectionPage() {
  const { matchId = "" } = useParams();
  return <Navigate replace to={resultInputPath(matchId)} />;
}
