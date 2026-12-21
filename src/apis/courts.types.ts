// 코트 찾기(매치 열기)에서 쓰는 코트 타입입니다. DB와의 변환은 courts.ts에서 합니다.

/** 코트 한 곳. 주소와 좌표는 비어 있을 수 있습니다(사용자가 등록한 코트 등). */
export type CourtPlace = {
  id: string;
  name: string;
  /** 서울 자치구. 예: "서초구" */
  district: string;
  /** 예: "서울 서초구 신반포로16길 30" */
  address: string | null;
  latitude: number | null;
  longitude: number | null;
};

/** 브라우저 위치 정보로 얻은 내 위치 */
export type GeoPoint = {
  latitude: number;
  longitude: number;
};

/** 찾는 코트가 없을 때 등록하는 값 */
export type CourtRegistrationInput = {
  name: string;
  district: string;
};
