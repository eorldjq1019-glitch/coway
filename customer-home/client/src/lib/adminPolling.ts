import { useIsAdminIdle } from "./adminIdle";

export interface PollIntervalOptions {
  /** 자리 비움에도 멈추지 않는 필수 폴링 (새 상담 감지 목록, 알림 종 등) */
  essential?: boolean;
  /** 사용자가 활성화/비활성화 제어 (false이면 항상 폴링 중단) */
  enabled?: boolean;
  /** 사용자가 직접 켠 경우 (true이면 자리 비움이어도 폴링 유지) */
  userEnabled?: boolean;
}

export const ADMIN_POLL_INTERVALS = {
  NOTIFICATION_BELL: 120_000,    // 2분 (셸 알림 종, 필수)
  AGENT_STATUS: 300_000,          // 5분 (근태 상태)
  FEATURE_FLAGS: 900_000,         // 15분 (기능 플래그 1회 관찰자)
  DASHBOARD_METRICS: 120_000,     // 2분 (총괄 관제 실시간 지표)
  DASHBOARD_REQUESTS: 60_000,     // 60초 (총괄 관제 새 상담 감지 원천, 필수)
  DASHBOARD_REQUESTS_SAFETY: 600_000, // 10분 (대시보드 전체 재조회 안전망)
  DASHBOARD_USERS: 120_000,       // 2분 (담당자 목록)
  RADAR_BOARD: 120_000,           // 2분 (상담원 실시간 관제 레이더)
  LEAD_INBOX_LIST: 60_000,        // 60초 (인박스 리드 목록, 필수)
  LEAD_INBOX_LIVE: 15_000,        // 15초 (인박스 Live 모드, 사용자 활성화)
  SYSTEM_STATUS: 300_000,         // 5분 (관제 시스템 상태 및 health)
  HANDOVER_NOTES: 300_000,        // 5분 (지점 교대 인계 노트)
  PORTAL_MESSAGES: 120_000,       // 2분 (상담 서랍 메시지 목록)
  PORTAL_REISSUE: 120_000,        // 2분 (상담 서랍 재발급 상태)
} as const;

export function usePollInterval(
  baseMs: number | false | undefined,
  opts?: PollIntervalOptions
): number | false {
  const isIdle = useIsAdminIdle();

  if (!baseMs || baseMs <= 0) return false;
  if (opts?.enabled === false) return false;
  if (opts?.userEnabled) return baseMs;
  if (opts?.essential) return baseMs;
  if (isIdle) return false;
  return baseMs;
}
