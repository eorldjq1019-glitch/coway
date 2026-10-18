export const DEVELOPER_ONLY_CONFIG_KEYS = [
  "site_verification",
  "sla",
  "autoAssign",
  "sms_provider",
  "llm.gemini",
  "llm.openai",
  "llm.anthropic",
  "solapi_sms",
  "aligo_sms",
] as const;

export type DeveloperOnlyConfigKey = (typeof DEVELOPER_ONLY_CONFIG_KEYS)[number];

const DEVELOPER_ONLY_KEYS_LOWER = new Set<string>(
  DEVELOPER_ONLY_CONFIG_KEYS.map((k) => k.toLowerCase())
);

// 키 trim 후 소문자로 비교하여 개발자 전용 여부 판정 ("SLA", "sla ", "Sla" 모두 일치)
export function isDeveloperOnlyKey(key?: string | null): boolean {
  if (!key || typeof key !== "string") return false;
  return DEVELOPER_ONLY_KEYS_LOWER.has(key.trim().toLowerCase());
}

// 10-18 사장님 승인: 대표 계정의 목록 조회(list)에서 폐쇄되는 기술 설정 키
const CLOSED_FOR_PRESIDENT_KEYS = new Set<string>([
  "site_verification",
  "sla",
  "autoassign",
  "sms_provider",
]);

export function isClosedFromPresidentList(key?: string | null): boolean {
  if (!key || typeof key !== "string") return false;
  return CLOSED_FOR_PRESIDENT_KEYS.has(key.trim().toLowerCase());
}
