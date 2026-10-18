export const DEVELOPER_ONLY_CONFIG_KEYS = [
  "site_verification",
  "sla",
  "autoAssign",
  "sms_provider",
  "capacityLimits",
  "capacityAlertPhone",
  "capacity_vercel_spend",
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

// 10-18 사장님 승인 / IA1 후속: 저장 차단 키 = 목록 숨김 키로 단일 목록 통일
export function isClosedFromPresidentList(key?: string | null): boolean {
  return isDeveloperOnlyKey(key);
}

