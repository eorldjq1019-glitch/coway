type PrivacyConsentSection = { title: string; content: string; emphasis?: string };

/** 문구를 바꿀 때 이 값을 올리는 것이 규칙 */
export const PRIVACY_CONSENT_VERSION = "2026-09-13";

export const privacyConsentSections: PrivacyConsentSection[] = [
  { title: "수집·이용 항목", content: "이름, 휴대전화번호, 상담 희망 시간" },
  { title: "수집·이용 목적", content: "코웨이 더좋은 공식대리점 상담 신청 접수, 담당자 배정, 상담 회신 및 상담 이력 관리" },
  { title: "보유·이용 기간", content: "상담 종료일로부터 5년 보관 후 지체 없이 파기합니다. 다만, 관계 법령에 따라 보존해야 하는 경우에는 해당 법령에서 정한 기간 동안 보관합니다.", emphasis: "상담 종료일로부터 5년" },
  { title: "동의 거부권 및 불이익", content: "개인정보 수집 및 이용에 동의하지 않을 수 있습니다. 다만, 동의하지 않으실 경우 상담 신청 및 상담 안내가 제한됩니다." },
] as const;

export function resolveConsentToggle(privacyAcknowledged: boolean, checked: boolean) {
  if (checked && !privacyAcknowledged) return { consent: false, shouldOpenPrivacy: true };
  return { consent: checked, shouldOpenPrivacy: false };
}
