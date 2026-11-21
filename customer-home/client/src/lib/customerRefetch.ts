/**
 * 시간 주기 재조회 대신 화면 열 때·탭 복귀 때만(대형 서비스 방식, 사장님 10-21).
 */

export const CUSTOMER_STALE_TIMES = {
  FEATURE_FLAGS: 30 * 1000, // 기능 플래그 30초 (관리자 스위치가 고객 화면에 늦어도 1분 반 안에 반영: 화면 30초 + 서버 메모리 30초 + 응답 캐시 10초·재검증 20초)
  PORTAL: 30 * 1000,            // 내 상담 30초
  PORTAL_MESSAGES: 30 * 1000,   // 내 상담 메시지 30초
  FAMILY_VOTES: 30 * 1000,      // 가족 투표 30초
} as const;

export const ON_DEMAND_REFETCH = {
  refetchInterval: false,
  refetchIntervalInBackground: false,
  refetchOnWindowFocus: true,
  refetchOnMount: true,
  staleTime: 30 * 1000,
} as const;

export function onDemandRefetch(staleMs: number = 30 * 1000) {
  return {
    refetchInterval: false as const,
    refetchIntervalInBackground: false as const,
    refetchOnWindowFocus: true as const,
    refetchOnMount: true as const,
    staleTime: staleMs,
  };
}
