import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { usePollInterval, ADMIN_POLL_INTERVALS } from "@/lib/adminPolling";
import { useAdminDashboardRefresh } from "@/pages/adminDashboardRefresh";

export interface UseLeadInboxOptions {
  source?: string;
  scope?: "my" | "branch" | "all" | "unassigned";
  refetchInterval?: number;
  onNewLeads?: (leads: any[]) => void;
  /** 단위 테스트나 외부 주입용 최신 변경 시각 */
  latestUpdatedAt?: string | null;
}

export function useLeadInbox(options: UseLeadInboxOptions = {}) {
  const {
    source,
    scope = "all",
    refetchInterval = ADMIN_POLL_INTERVALS.LEAD_INBOX_LIST,
    onNewLeads,
    latestUpdatedAt,
  } = options;
  const isDirectScope = scope === "my" || scope === "unassigned";

  const utils = trpc.useUtils();
  const pollInterval = usePollInterval(refetchInterval, { essential: true });

  const query = trpc.leadInbox.list.useQuery(
    { source, scope },
    {
      refetchInterval: false,
      refetchIntervalInBackground: false,
      staleTime: 5000,
    }
  );

  useAdminDashboardRefresh(query.refetch, {
    pollInterval,
    latestUpdatedAt,
    latestInput: {
      scope: scope === "branch" ? "branch" : "all",
      ...(source ? { source } : {}),
    },
  });

  const [extraPages, setExtraPages] = useState<any[]>([]);
  const [extraCursor, setExtraCursor] = useState<{ updatedAt: string; id: string } | undefined>(undefined);
  const [extraHasMore, setExtraHasMore] = useState<boolean | undefined>(undefined);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  // 1페이지 항목과 추가 페이지 항목 결합 (1페이지 최신 우선 중복 제거)
  const items = useMemo(() => {
    const page1 = query.data?.items ?? [];
    if (extraPages.length === 0) return page1;
    const seen = new Set(page1.map((i: any) => i.id));
    const merged = [...page1];
    for (const item of extraPages) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        merged.push(item);
      }
    }
    return merged;
  }, [query.data?.items, extraPages]);

  const hasMore = extraHasMore !== undefined ? extraHasMore : Boolean(query.data?.hasMore);
  const currentCursor = extraCursor !== undefined ? extraCursor : query.data?.nextCursor;

  const loadMore = useCallback(async () => {
    if (!hasMore || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const res = await (utils as any).leadInbox.list.fetch({
        source,
        scope,
        cursor: currentCursor,
      });
      if (res) {
        setExtraPages((prev) => [...prev, ...(res.items ?? [])]);
        setExtraCursor(res.nextCursor);
        setExtraHasMore(Boolean(res.hasMore));
      }
    } catch (err: any) {
      toast.error(err.message || "추가 리드를 불러오지 못했습니다.");
    } finally {
      setIsLoadingMore(false);
    }
  }, [hasMore, isLoadingMore, utils, source, scope, currentCursor]);

  const prevIdsRef = useRef<Set<string>>(new Set());
  const isFirstRun = useRef(true);

  useEffect(() => {
    if (!onNewLeads || items.length === 0) return;
    if (isFirstRun.current) {
      isFirstRun.current = false;
      prevIdsRef.current = new Set(items.map((i: any) => i.id));
      return;
    }
    const newItems = items.filter((i: any) => !prevIdsRef.current.has(i.id));
    if (newItems.length > 0) onNewLeads(newItems);
    prevIdsRef.current = new Set(items.map((i: any) => i.id));
  }, [items, onNewLeads]);

  const claimLeadMutation = trpc.leadInbox.claimLead.useMutation({
    onSuccess: () => {
      toast.success("상담 리드를 선점했습니다.");
      if (isDirectScope) utils.leadInbox.list.invalidate();
      else utils.leadInbox.latestChange.invalidate();
    },
    onError: (err) => toast.error(err.message || "리드 선점에 실패했습니다."),
  });

  const updateStageMutation = trpc.leadInbox.updateStage.useMutation({
    onSuccess: () => {
      toast.success("진행 단계가 변경되었습니다.");
      if (isDirectScope) utils.leadInbox.list.invalidate();
      else utils.leadInbox.latestChange.invalidate();
    },
    onError: (err) => toast.error(err.message || "단계 변경에 실패했습니다."),
  });

  const claimLead = useCallback((id: string) => claimLeadMutation.mutateAsync({ id }), [claimLeadMutation]);
  const updateStage = useCallback((id: string, stage: string, note?: string) => updateStageMutation.mutateAsync({ id, stage, note }), [updateStageMutation]);

  return {
    leads: items,
    items,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    claimLead,
    updateStage,
    isClaiming: claimLeadMutation.isPending,
    isUpdatingStage: updateStageMutation.isPending,
    hasMore,
    loadMore,
    isLoadingMore,
  };
}
