// 소셜 로그인 실패를 다이얼로그 종류로 나눕니다(ONB-01-03).
// Supabase는 소셜 로그인 뒤 돌아온 주소(/auth/callback)에
// ?error=...&error_code=...&error_description=... 형태로 오류를 붙여 보냅니다.

/** 첫 화면(/) 위에 띄우는 로그인 실패 다이얼로그 종류입니다. */
export type LoginErrorKind = "general" | "email_exists" | "email_consent";

/** 첫 화면 주소에서 다이얼로그 종류를 담는 쿼리 이름. 예: /?login_error=email_exists */
export const LOGIN_ERROR_PARAM = "login_error";

export const LOGIN_ERROR_COPY: Record<
  LoginErrorKind,
  { title: string; description: string }
> = {
  general: {
    title: "문제가 발생했어요.",
    description: "일시적인 오류가 발생했어요.\n다시 시도해주세요.",
  },
  email_exists: {
    title: "이미 가입된 이메일이에요.",
    description: "해당 이메일은 다른 소셜 계정으로\n가입되어 있어요.",
  },
  email_consent: {
    title: "이메일 정보 제공이 필요해요.",
    description: "원활한 로그인을 위해 이메일 정보 제공에\n동의해 주세요.",
  },
};

const EMAIL_EXISTS_CODES = new Set([
  "email_exists",
  "identity_already_exists",
  "user_already_exists",
  "email_conflict_identity_not_deletable",
]);

function isLoginErrorKind(value: string | null): value is LoginErrorKind {
  return value !== null && value in LOGIN_ERROR_COPY;
}

/**
 * 소셜 로그인 뒤 돌아온 주소의 오류를 읽습니다.
 * 오류가 없으면 null, 사용자가 로그인을 취소했으면 "canceled"입니다.
 */
export function getCallbackError(location: {
  search: string;
  hash: string;
}): LoginErrorKind | "canceled" | null {
  const params = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
  const read = (name: string) => params.get(name) ?? hash.get(name);

  const error = read("error");
  if (error === null) return null;

  const code = read("error_code") ?? "";
  // 카카오·구글 로그인 화면에서 취소를 누르면 오류 없이 첫 화면으로 돌아갑니다.
  // 같은 access_denied라도 가입 막힘처럼 다른 오류 코드가 있으면 실패로 봅니다.
  if (error === "access_denied" && (code === "" || code === "access_denied")) {
    return "canceled";
  }

  const description = (read("error_description") ?? "").toLowerCase();
  if (
    EMAIL_EXISTS_CODES.has(code) ||
    /already|multiple accounts|same email/.test(description)
  ) {
    return "email_exists";
  }
  // 예: "Error getting user email from external provider"
  // 카카오에서 이메일 제공에 동의하지 않으면 Supabase가 이메일을 받지 못합니다.
  if (description.includes("email")) return "email_consent";

  return "general";
}

/** 첫 화면 주소의 쿼리에서 다이얼로그 종류를 읽습니다. */
export function readLoginError(search: string): LoginErrorKind | null {
  const kind = new URLSearchParams(search).get(LOGIN_ERROR_PARAM);
  return isLoginErrorKind(kind) ? kind : null;
}

/** 다이얼로그를 띄울 첫 화면 주소의 쿼리. 예: "?login_error=general" */
export function loginErrorSearch(kind: LoginErrorKind) {
  return `?${new URLSearchParams({ [LOGIN_ERROR_PARAM]: kind })}`;
}
