// 자유 입력 문구(공유 메시지·투표 코멘트)에 전화번호·이메일이 섞였는지 보는 순수 함수.
// db 모듈 밖에 두어 라우터 입력 검증에서도 쓰고, db 를 목으로 바꾼 테스트에서도 그대로 동작한다.
export const PHONE_REGEX = /01[016789]-?\d{3,4}-?\d{4}/;
export const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

export function containsPii(text: string): boolean {
  return PHONE_REGEX.test(text) || EMAIL_REGEX.test(text);
}
