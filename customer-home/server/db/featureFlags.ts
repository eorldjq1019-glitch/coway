/**
 * [COWAY FEATURE FLAGS] 시스템 기능 실시간 잠금/활성화 데이터 매니저
 * 개발자 최상위 권한 기능 온오프 및 긴급 킬스위치 제어
 */
import { firestore } from "../_core/firestore.js";
import { EXTRA_FLAGS } from "./featureFlagsExtra.js";

export interface FeatureFlag {
  key: string;
  name: string;
  description: string;
  category: "SHOWROOM" | "COMMERCE" | "AI_CTI" | "PARTNERS" | "SYSTEM" | `MENU_${string}`;
  isEnabled: boolean;
  disabledMessage: string;
  targetScope: "ALL" | "CLIENT_ONLY" | "ADMIN_ONLY";
  updatedBy: string;
  updatedAt: Date;
  hiddenFromPublic?: boolean;
  enabledAt?: Date | null;
}

export const DEFAULT_FLAGS: FeatureFlag[] = [
  {
    key: "online_quote",
    name: "상담 신청 '연락 없이 견적만 받기' 칸",
    description: "고객 상담 신청 화면의 세 번째 칸을 보이거나 숨깁니다. 꺼도 전화·문자 상담 신청은 그대로 됩니다.",
    category: "COMMERCE",
    isEnabled: true,
    disabledMessage: "현재 온라인 상담 신청 시스템 점검 중입니다. 지점 유선 번호로 문의해 주세요.",
    targetScope: "CLIENT_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
  },
  {
    key: "ai_callcenter",
    name: "AI 콜센터 데모 메뉴",
    description: "개발자 콘솔의 AI 콜센터(데모) 카드와 /callcenter 주소를 보이거나 막음",
    category: "AI_CTI",
    isEnabled: true,
    disabledMessage: "AI 음성 상담 기능이 일시 점검 중입니다.",
    targetScope: "ADMIN_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
  },
  {
    key: "partner_recruiting",
    name: "세컨드잡 관리 메뉴",
    description: "관리자의 세컨드잡(파트너) 메뉴·화면·관리 기능 전체를 끄고 켭니다. 고객의 세컨드잡 신청·추천 링크와 파트너 본인 화면은 막지 않습니다.",
    category: "PARTNERS",
    isEnabled: true,
    disabledMessage: "신규 파트너스 모집이 일시 마감되었습니다. 다음 차수에 지원해 주세요.",
    targetScope: "ALL",
    updatedBy: "system",
    updatedAt: new Date(),
  },
  {
    key: "consultation_lock",
    name: "상담 동시 열람 막기",
    description: "켜면 다른 상담원이 열어 둔 상담은 잠시 못 엽니다(중복 통화 방지). 끄면 누구나 같이 엽니다.",
    category: "AI_CTI",
    isEnabled: true,
    disabledMessage: "상담 락이 일시 해제되어 자유 열람 모드로 운영됩니다.",
    targetScope: "ADMIN_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
  },
  {
    key: "excel_data_export",
    name: "고객 데이터 엑셀 받기",
    description: "대표·개발자 전용 — 상담함·고객 관리 상단 '고객 데이터 엑셀 받기' 버튼. 연락처는 기본 가림, 내보내기 사유 입력 필수, 시간당 10회 제한",
    category: "SYSTEM",
    isEnabled: true,
    disabledMessage: "보안 점검을 위해 고객 데이터 엑셀 다운로드 기능이 일시 잠금되었습니다.",
    targetScope: "ADMIN_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
  },
  {
    key: "emergency_killswitch",
    name: "🚨 전사 비상 셧다운 킬스위치",
    description: "누르면 고객 사이트와 관리자 화면 전체에 '점검 중입니다'가 뜨고 모든 서버 요청이 멈춥니다(상담 접수 포함). 개발자 계정만 들어와서 해제할 수 있습니다. 반영까지 최대 1분.",
    category: "SYSTEM",
    isEnabled: false,
    disabledMessage: "현재 긴급 서버 점검이 진행 중입니다. 잠시 후 다시 접속해 주세요.",
    targetScope: "ALL",
    updatedBy: "system",
    updatedAt: new Date(),
  },
  ...EXTRA_FLAGS,
];

// 메모리 캐시 (30초 TTL)
let cachedFlags: FeatureFlag[] = [...DEFAULT_FLAGS];
let lastFetchedAt = 0;
let hasSucceeded = false;
let currentState: "fresh" | "stale" | "failed" = "failed";

export async function listFeatureFlagsWithState(): Promise<{
  flags: FeatureFlag[];
  state: "fresh" | "stale" | "failed";
}> {
  const now = Date.now();
  if (now - lastFetchedAt < 30000 && cachedFlags.length > 0) {
    return { flags: cachedFlags, state: currentState };
  }

  try {
    const snap = await firestore.collection("system_feature_flags").get();
    if (snap.empty) {
      cachedFlags = [...DEFAULT_FLAGS];
      hasSucceeded = true;
      currentState = "fresh";
      lastFetchedAt = now;
      return { flags: cachedFlags, state: "fresh" };
    }

    const flagsMap = new Map<string, FeatureFlag>();
    DEFAULT_FLAGS.forEach(f => flagsMap.set(f.key, f));

    snap.docs.forEach(doc => {
      const data = doc.data() as any;
      const existing = flagsMap.get(doc.id);
      if (existing) {
        const rawEnabledAt = data.enabledAt !== undefined ? data.enabledAt : existing.enabledAt;
        const enabledAt = rawEnabledAt?.toDate ? rawEnabledAt.toDate() : (rawEnabledAt instanceof Date ? rawEnabledAt : (rawEnabledAt ? new Date(rawEnabledAt) : (rawEnabledAt === null ? null : (existing.enabledAt ?? null))));
        flagsMap.set(doc.id, {
          ...existing,
          isEnabled: data.isEnabled ?? existing.isEnabled,
          disabledMessage: data.disabledMessage ?? existing.disabledMessage,
          updatedBy: data.updatedBy ?? existing.updatedBy,
          updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : new Date(),
          enabledAt,
        });
      }
    });

    cachedFlags = Array.from(flagsMap.values());
    hasSucceeded = true;
    currentState = "fresh";
    lastFetchedAt = now;
    return { flags: cachedFlags, state: "fresh" };
  } catch (err) {
    console.warn("[featureFlags] list failed:", (err as any)?.message ?? err);
    lastFetchedAt = now - 25000;
    currentState = hasSucceeded ? "stale" : "failed";
    return { flags: cachedFlags, state: currentState };
  }
}

export async function listFeatureFlags(): Promise<FeatureFlag[]> {
  const res = await listFeatureFlagsWithState();
  return res.flags;
}

export async function setFeatureFlag(
  key: string,
  isEnabled: boolean,
  updatedBy: string,
  disabledMessage?: string
): Promise<FeatureFlag> {
  const existing = cachedFlags.find(f => f.key === key) || DEFAULT_FLAGS.find(f => f.key === key);
  if (!existing) {
    throw new Error(`존재하지 않는 기능 키입니다: ${key}`);
  }

  const wasEnabled = Boolean(existing.isEnabled);
  let enabledAt: Date | null = existing.enabledAt ?? null;
  if (!wasEnabled && isEnabled) {
    enabledAt = new Date();
  } else if (wasEnabled && !isEnabled) {
    enabledAt = null;
  }

  const updated: FeatureFlag = {
    ...existing,
    isEnabled,
    disabledMessage: disabledMessage ?? existing.disabledMessage,
    updatedBy,
    updatedAt: new Date(),
    enabledAt,
  };

  // Firestore 영구 반영 (실패 시 무음 삼킴 없이 예외를 던져 캐시 오염 및 거짓 성공 방지)
  await firestore.collection("system_feature_flags").doc(key).set({
    isEnabled: updated.isEnabled,
    disabledMessage: updated.disabledMessage,
    updatedBy: updated.updatedBy,
    updatedAt: updated.updatedAt,
    enabledAt: updated.enabledAt ?? null,
  }, { merge: true });

  cachedFlags = cachedFlags.map(f => (f.key === key ? updated : f));
  lastFetchedAt = Date.now();
  hasSucceeded = true;
  currentState = "fresh";
  return updated;
}
