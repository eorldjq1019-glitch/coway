export const DEVELOPER_ONLY_CONFIG_KEYS = [
  "site_verification",
  "siteVerification",
  "sla",
  "autoAssign",
  "sms_provider",
  "solapi_sms",
  "aligo_sms",
  "llm.gemini",
  "llm.openai",
  "llm.anthropic",
  "capacityLimits",
  "capacityAlertPhone",
  "capacity_vercel_spend", // capacityState/vercel_spend 전용 컬렉션으로 이관됨 (옛 systemConfigs 문서 보호를 위해 유지)
  "agent_sms_daily_budget",
  "agent_sms_hourly_max",
] as const;

export type DeveloperOnlyConfigKey = (typeof DEVELOPER_ONLY_CONFIG_KEYS)[number];

const DEVELOPER_ONLY_KEYS_LOWER = new Set<string>(
  DEVELOPER_ONLY_CONFIG_KEYS.map((k) => k.toLowerCase())
);

// 키 trim 후 소문자로 비교하여 개발자 전용 여부 판정 ("SLA", "sla ", "Sla" 모두 일치)
// llm. 접두사 규칙: llm. 으로 시작하는 모든 키는 개발자 전용
export function isDeveloperOnlyKey(key?: string | null): boolean {
  if (!key || typeof key !== "string") return false;
  const normalized = key.trim().toLowerCase();
  if (normalized.startsWith("llm.")) return true;
  return DEVELOPER_ONLY_KEYS_LOWER.has(normalized);
}

// 저장 차단 키 = 목록 숨김 키로 단일 목록 통일
export function isClosedFromPresidentList(key?: string | null): boolean {
  return isDeveloperOnlyKey(key);
}

