import { useEffect, useRef } from "react";
import { trpc } from "../lib/trpc.js";
import { ADMIN_POLL_INTERVALS, usePollInterval } from "../lib/adminPolling.js";

export interface UseAdminDashboardRefreshOptions {
  enabled?: boolean;
  pollInterval?: number | false;
  safetyInterval?: number | false;
  /** 단위 테스트나 외부 주입용 최신 변경 시각 (제공 시 내부 trpc 쿼리 대신 사용) */
  latestUpdatedAt?: string | null;
  /** 표식 쿼리 입력(scope·source 등). 대시보드는 undefined */
  latestInput?: {
    scope?: "branch" | "all";
    source?: string;
    status?: string;
    marketingConsent?: boolean;
  };
}

/**
 * 대시보드 및 인박스 상담 목록의 불필요한 상시 재조회를 방지하고,
 * 주기마다 가벼운 표식(leadInbox.latestChange)을 확인하여 값이 바뀌었을 때만 재조회합니다.
 * 안전망으로 10분마다 1회 전체 재조회를 수행합니다.
 */
export function useAdminDashboardRefresh(
  onRefetch: () => void | Promise<unknown>,
  options?: UseAdminDashboardRefreshOptions
): void {
  const enabled = options?.enabled !== false;
  const defaultPollInterval = usePollInterval(
    ADMIN_POLL_INTERVALS.DASHBOARD_REQUESTS,
    { essential: true }
  );
  const pollInterval = options?.pollInterval ?? defaultPollInterval;
  const safetyInterval =
    options?.safetyInterval ?? ADMIN_POLL_INTERVALS.DASHBOARD_REQUESTS_SAFETY;

  const isCustomLatest = options?.latestUpdatedAt !== undefined;
  const trpcAny = trpc as any;
  const executeQuery = trpcAny?.leadInbox?.latestChange?.useQuery ?? (() => ({ data: undefined }));
  const latestQuery = executeQuery(options?.latestInput, {
    enabled: enabled && !isCustomLatest && Boolean(pollInterval),
    refetchInterval: enabled ? pollInterval : false,
    refetchIntervalInBackground: false,
  });

  const effectiveLatest = isCustomLatest
    ? options.latestUpdatedAt
    : latestQuery.data?.latestUpdatedAt;

  const lastSeenRef = useRef<string | null | undefined>(undefined);
  const isInitializedRef = useRef<boolean>(false);
  const onRefetchRef = useRef(onRefetch);
  onRefetchRef.current = onRefetch;

  const inputKey = JSON.stringify(options?.latestInput);
  useEffect(() => {
    lastSeenRef.current = undefined;
    isInitializedRef.current = false;
  }, [inputKey]);

  // 1. 표식이 변경되었을 때만 onRefetch 실행 (초기 마운트 시에는 이미 첫 조회가 이뤄지므로 스킵)
  useEffect(() => {
    if (!enabled) return;
    if (effectiveLatest === undefined) return;

    if (!isInitializedRef.current) {
      isInitializedRef.current = true;
      lastSeenRef.current = effectiveLatest;
      return;
    }

    if (effectiveLatest !== lastSeenRef.current) {
      lastSeenRef.current = effectiveLatest;
      onRefetchRef.current();
    }
  }, [enabled, effectiveLatest]);

  // 2. 10분(600_000ms) 안전망 정주기 재조회
  useEffect(() => {
    if (!enabled || !safetyInterval || safetyInterval <= 0) return;
    const timer = setInterval(() => {
      onRefetchRef.current();
    }, safetyInterval);
    return () => clearInterval(timer);
  }, [enabled, safetyInterval]);
}
