import { FirebaseError } from "firebase/app";

export function describeFirebaseAuthError(reason: unknown): { code: string; message: string } {
  const code = reason instanceof FirebaseError ? reason.code : "unknown";
  const messages: Record<string, string> = {
    "auth/invalid-api-key": "Firebase Web API 키가 유효하지 않습니다. 환경 변수를 확인하세요.",
    "auth/api-key-not-valid": "Firebase API 키가 현재 프로젝트에서 사용할 수 없습니다.",
    "auth/operation-not-allowed": "Firebase Authentication에서 이메일/비밀번호 인증이 활성화되지 않았습니다.",
    "auth/invalid-credential": "이메일 또는 비밀번호가 올바르지 않습니다.",
    "auth/invalid-email": "이메일 주소 형식이 올바르지 않습니다.",
    "auth/user-disabled": "이 계정은 비활성화되어 있습니다.",
    "auth/too-many-requests": "요청 시도가 너무 많습니다. 잠시 후 다시 시도하세요.",
    "auth/network-request-failed": "Firebase 인증 서버에 연결하지 못했습니다. 네트워크 설정을 확인하세요.",
    "auth/email-already-in-use": "이미 등록된 이메일 주소입니다. 기존 계정으로 로그인해 주세요.",
    "auth/weak-password": "비밀번호는 최소 6자 이상으로 설정해야 합니다.",
  };
  return { code, message: messages[code] ?? `Firebase 인증 오류가 발생했습니다. (${code})` };
}
