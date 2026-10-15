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
  category: "SHOWROOM" | "COMMERCE" | "AI_CTI" | "PARTNERS" | "SYSTEM";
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
    key: "showroom_3d", name: "3D 홈투어 쇼룸", description: "고객용 3D/2.5D 실감형 가전 배치 뷰어 및 공간 탐색",
    category: "SHOWROOM", isEnabled: true, disabledMessage: "현재 3D 쇼룸 시스템 점검 중입니다. 2D 카탈로그를 이용해 주세요.",
    targetScope: "ALL", updatedBy: "system", updatedAt: new Date(),
  },
  {
    key: "online_quote", name: "온라인 견적 & 간편 렌탈 신청", description: "생수 1병 값 실시간 견적서 산출 및 즉시 상담 인입 폼",
    category: "COMMERCE", isEnabled: true, disabledMessage: "현재 온라인 상담 신청 시스템 점검 중입니다. 지점 유선 번호로 문의해 주세요.",
    targetScope: "CLIENT_ONLY", updatedBy: "system", updatedAt: new Date(),
  },
  {
    key: "ai_callcenter", name: "AI 보이스 콜센터 & CTI", description: "Web Speech AI 실시간 음성 통화 시뮬레이터 및 VOC 리드 자동화",
    category: "AI_CTI", isEnabled: true, disabledMessage: "AI 음성 상담 기능이 일시 점검 중입니다.",
    targetScope: "ADMIN_ONLY", updatedBy: "system", updatedAt: new Date(),
  },
  {
    key: "partner_recruiting", name: "파트너스 리크루팅 & 추천인 공유", description: "신규 파트너스 가입 신청 및 30일 쿠키 귀속 공유 링크",
    category: "PARTNERS", isEnabled: true, disabledMessage: "신규 파트너스 모집이 일시 마감되었습니다. 다음 차수에 지원해 주세요.",
    targetScope: "ALL", updatedBy: "system", updatedAt: new Date(),
  },
  {
    key: "consultation_lock", name: "상담 리드 15분 선점 락", description: "동일 리드 중복 통화 방지 15분 분산 임대 락",
    category: "AI_CTI", isEnabled: true, disabledMessage: "상담 락이 일시 해제되어 자유 열람 모드로 운영됩니다.",
    targetScope: "ADMIN_ONLY", updatedBy: "system", updatedAt: new Date(),
  },
  {
    key: "filter_autodelivery", name: "정기 필터 자동 배송 디스패처", description: "IoT 필터 잔여 5% 미만 감지 시 자동 출고 티켓 발행",
    category: "SYSTEM", isEnabled: true, disabledMessage: "필터 자동 배송 디스패처가 일시 정지되었습니다.",
    targetScope: "ADMIN_ONLY", updatedBy: "system", updatedAt: new Date(),
  },
  {
    key: "payout_settlement", name: "3.3% 원천징수 원클릭 정산", description: "파트너스 커미션 1원 단위 정밀 계산 및 정산 락 실행",
    category: "PARTNERS", isEnabled: true, disabledMessage: "정산 시스템 마감 점검 중입니다.",
    targetScope: "ADMIN_ONLY", updatedBy: "system", updatedAt: new Date(),
  },
  {
    key: "excel_data_export", name: "고객 데이터 연도/월별 엑셀 다운로드", description: "대표·개발자 전용 — 상담함·고객 관리 상단 '고객 데이터 엑셀 받기' 버튼. 연락처는 기본 가림, 내보내기 사유 입력 필수, 시간당 10회 제한",
    category: "SYSTEM", isEnabled: true, disabledMessage: "보안 점검을 위해 고객 데이터 엑셀 다운로드 기능이 일시 잠금되었습니다.",
    targetScope: "ADMIN_ONLY", updatedBy: "system", updatedAt: new Date(),
  },
  {
    key: "emergency_killswitch", name: "🚨 전사 비상 셧다운 킬스위치", description: "켜면 관리자 메뉴 일부와 데이터 내보내기·정산 등 서버 보호 기능이 즉시 막힙니다. 고객 상담 접수는 막지 않습니다.",
    category: "SYSTEM", isEnabled: false, disabledMessage: "현재 긴급 서버 점검이 진행 중입니다. 잠시 후 다시 접속해 주세요.",
    targetScope: "ALL", updatedBy: "system", updatedAt: new Date(),
  },
  ...EXTRA_FLAGS,
];

// 메모리 캐시 (30초 TTL)
let cachedFlags: FeatureFlag[] = [...DEFAULT_FLAGS];
let lastFetchedAt = 0;

export async function listFeatureFlags(): Promise<FeatureFlag[]> {
  const now = Date.now();
  if (now - lastFetchedAt < 30000 && cachedFlags.length > 0) {
    return cachedFlags;
  }

  try {
    const snap = await firestore.collection("system_feature_flags").get();
    if (snap.empty) {
      cachedFlags = [...DEFAULT_FLAGS];
      return cachedFlags;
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
    lastFetchedAt = now;
    return cachedFlags;
  } catch (err) {
    console.warn("[featureFlags] list failed:", (err as any)?.message ?? err);
    lastFetchedAt = now - 25000;
    return cachedFlags;
  }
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
  return updated;
}
