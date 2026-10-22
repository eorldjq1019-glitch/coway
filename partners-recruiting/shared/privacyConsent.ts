export type PrivacyConsentSection = { title: string; content: string; emphasis?: string };

/** 문구를 바꿀 때 이 값을 올리는 것이 규칙 */
export const PRIVACY_CONSENT_VERSION = "2026-09-13";

export const privacyConsentSections: PrivacyConsentSection[] = [
  { title: "수집·이용 항목", content: "이름, 휴대전화번호, 상담 희망 시간" },
  { title: "수집·이용 목적", content: "코웨이 더좋은 공식대리점 상담 신청 접수, 담당자 배정, 상담 회신 및 상담 이력 관리" },
  { title: "보유·이용 기간", content: "상담 종료일로부터 5년 보관 후 지체 없이 파기합니다. 다만, 관계 법령에 따라 보존해야 하는 경우에는 해당 법령에서 정한 기간 동안 보관합니다.", emphasis: "상담 종료일로부터 5년" },
  { title: "동의 거부권 및 불이익", content: "개인정보 수집 및 이용에 동의하지 않을 수 있습니다. 다만, 동의하지 않으실 경우 상담 신청 및 상담 안내가 제한됩니다." },
] as const;

export const MARKETING_CONSENT_BODY =
  "1. 전송자: 코웨이 더좋은 공식대리점 본부 및 소속 지점\n2. 수신 채널: 휴대전화 문자 메시지(SMS/LMS), 카카오톡 알림톡/친구톡, 전화\n3. 전송 내용: 코웨이 더좋은 공식대리점 모집, 활동 안내, 결합 할인 혜택, 프로모션 및 신제품 안내\n4. 보유 및 이용 기간: 동의 철회 시 또는 마지막 거래·활동 후 2년 (2년 주기 재동의 확인)\n5. 철회 방법 및 불이익: 수신 문자 내 '수신거부' 회신 또는 관리자 연락처를 통해 언제든지 동의를 철회할 수 있습니다. 본 동의는 선택 사항이며, 미동의 시에도 상담 신청에 어떠한 불이익도 없습니다.";
