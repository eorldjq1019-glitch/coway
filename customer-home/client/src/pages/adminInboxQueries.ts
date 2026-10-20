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
  /** 단위 테스트나 외부 주입용 최신 변경 시각 */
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

  const leadsQuery = trpc.leadInbox.list.useQuery(mainInput, queryOpts);
  const unassignedScopeQuery = trpc.leadInbox.list.useQuery(
    { scope: "unassigned" as const, ...filterParams },
    { ...queryOpts, enabled: shouldFetchUnassignedScope }
  );

  const pollInterval = usePollInterval(
    realtimeMode ? ADMIN_POLL_INTERVALS.LEAD_INBOX_LIVE : ADMIN_POLL_INTERVALS.LEAD_INBOX_LIST,
    { essential: true, userEnabled: realtimeMode }
  );

  const refetchAll = () => {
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

  const rawList = shouldFetchUnassignedScope
    ? [...(leadsQuery.data?.items ?? []), ...(unassignedScopeQuery.data?.items ?? [])]
    : (leadsQuery.data?.items ?? []);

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
  };
}
