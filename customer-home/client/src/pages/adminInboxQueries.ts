import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { sortByDateDesc } from "@/lib/listSort";
import { usePollInterval, ADMIN_POLL_INTERVALS } from "@/lib/adminPolling";
import { useAdminDashboardRefresh } from "./adminDashboardRefresh";

export type AdminInboxTabType = "all" | "agent_pending_confirmation" | "unassigned" | "in_progress";

export interface UseAdminInboxQueriesParams {
  scope: "my" | "branch";
  statusTab: AdminInboxTabType;
  marketingOnly: boolean;
  source?: string;
  realtimeMode: boolean;
  canViewUnassignedScope?: boolean;
  latestUpdatedAt?: string | null;
}

export function useAdminInboxQueries({
  scope,
  statusTab,
  marketingOnly,
  source,
  realtimeMode,
  canViewUnassignedScope = false,
  latestUpdatedAt,
}: UseAdminInboxQueriesParams) {
  const isUnassigned = statusTab === "unassigned";
  const shouldFetchUnassignedScope = isUnassigned && canViewUnassignedScope;
  const filterParams: { marketingConsent?: boolean; source?: string } = {};
  if (marketingOnly) filterParams.marketingConsent = true;
  if (source) filterParams.source = source;

  const mainInput = isUnassigned
    ? { scope: "branch" as const, status: "unassigned", ...filterParams }
    : statusTab === "all"
      ? { scope, ...filterParams }
      : { scope, status: statusTab, ...filterParams };

  const queryOpts = {
    refetchInterval: false as const,
    refetchIntervalInBackground: false,
  };

  const getUtils = (trpc as Record<string, any>).useUtils;
  const utils = typeof getUtils === "function" ? getUtils() : null;
  const leadsQuery = trpc.leadInbox.list.useQuery(mainInput, queryOpts);
  const unassignedScopeQuery = trpc.leadInbox.list.useQuery(
    { scope: "unassigned" as const, ...filterParams },
    { ...queryOpts, enabled: shouldFetchUnassignedScope }
  );

  const [extraItems, setExtraItems] = useState<any[]>([]);
  const [extraCursor, setExtraCursor] = useState<{ updatedAt: string; id: string } | null>(null);
  const [extraHasMore, setExtraHasMore] = useState<boolean | null>(null);
  const [extraScanCapped, setExtraScanCapped] = useState<boolean | null>(null);
  const [isFetchingMore, setIsFetchingMore] = useState(false);

  const filterKey = `${scope}|${statusTab}|${marketingOnly}|${source ?? ""}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setExtraItems([]);
    setExtraCursor(null);
    setExtraHasMore(null);
    setExtraScanCapped(null);
  }

  const pollInterval = usePollInterval(
    realtimeMode ? ADMIN_POLL_INTERVALS.LEAD_INBOX_LIVE : ADMIN_POLL_INTERVALS.LEAD_INBOX_LIST,
    { essential: true, userEnabled: realtimeMode }
  );

  const refetchAll = () => {
    setExtraItems([]);
    setExtraCursor(null);
    setExtraHasMore(null);
    setExtraScanCapped(null);
    leadsQuery.refetch();
    if (shouldFetchUnassignedScope) unassignedScopeQuery.refetch();
  };

  const latestScope: "branch" | "all" =
    scope === "branch" && !shouldFetchUnassignedScope ? "branch" : "all";

  useAdminDashboardRefresh(refetchAll, {
    pollInterval,
    latestUpdatedAt,
    latestInput: {
      scope: latestScope,
      ...(source ? { source } : {}),
    },
  });

  const canLoadMore = scope === "branch" && !isUnassigned;
  const currentCursor = extraCursor !== null ? extraCursor : (leadsQuery.data as any)?.nextCursor;
  const hasMore = canLoadMore && (extraHasMore !== null ? extraHasMore : Boolean((leadsQuery.data as any)?.hasMore));
  const scanCapped = canLoadMore && (extraScanCapped !== null ? extraScanCapped : Boolean((leadsQuery.data as any)?.scanCapped));

  const loadMore = async () => {
    if (!hasMore || !currentCursor || isFetchingMore || !utils?.leadInbox?.list?.fetch) return;
    setIsFetchingMore(true);
    try {
      const nextRes = await utils.leadInbox.list.fetch({
        ...mainInput,
        cursor: currentCursor,
      });
      if (nextRes?.items) {
        setExtraItems((prev) => [...prev, ...nextRes.items]);
        setExtraCursor(nextRes.nextCursor ?? null);
        setExtraHasMore(Boolean(nextRes.hasMore));
        setExtraScanCapped(Boolean(nextRes.scanCapped));
      }
    } catch { /* fetch 실패 무시 */ }
    finally {
      setIsFetchingMore(false);
    }
  };

  const isTruncated = isUnassigned
    ? Boolean((leadsQuery.data as any)?.truncated || (unassignedScopeQuery.data as any)?.truncated)
    : scope === "my"
      ? Boolean((leadsQuery.data as any)?.truncated)
      : false;

  const rawList = shouldFetchUnassignedScope
    ? [...(leadsQuery.data?.items ?? []), ...(unassignedScopeQuery.data?.items ?? []), ...extraItems]
    : [...(leadsQuery.data?.items ?? []), ...extraItems];

  const seenIds = new Set<string>();
  const deduplicated = (rawList as any[]).filter((item) => {
    if (!item?.id || seenIds.has(item.id)) return false;
    seenIds.add(item.id);
    return true;
  });
  const leads = sortByDateDesc(deduplicated, (i) => i.updatedAt ?? i.createdAt);

  const agentPendingCount = leadsQuery.data?.agentPendingCount ?? 0;
  const isLoading = leadsQuery.isLoading || (shouldFetchUnassignedScope && unassignedScopeQuery.isLoading);
  const isError = leadsQuery.isError || (shouldFetchUnassignedScope && unassignedScopeQuery.isError);
  const errorMessage =
    leadsQuery.error?.message ||
    (shouldFetchUnassignedScope ? unassignedScopeQuery.error?.message : undefined) ||
    "리드 목록을 불러오지 못했습니다.";

  return {
    leads,
    leadsQuery,
    unassignedScopeQuery,
    agentPendingCount,
    isLoading,
    isError,
    errorMessage,
    refetchAll,
    hasMore,
    scanCapped,
    isTruncated,
    loadMore,
    isFetchingMore,
  };
}
