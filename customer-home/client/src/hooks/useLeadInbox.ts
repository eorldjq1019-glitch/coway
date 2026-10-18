import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { usePollInterval, ADMIN_POLL_INTERVALS } from "@/lib/adminPolling";

export interface UseLeadInboxOptions {
  source?: string;
  scope?: "my" | "branch" | "all" | "unassigned";
  refetchInterval?: number;
  onNewLeads?: (leads: any[]) => void;
}

export function useLeadInbox(options: UseLeadInboxOptions = {}) {
  const { source, scope = "all", refetchInterval = ADMIN_POLL_INTERVALS.LEAD_INBOX_LIST, onNewLeads } = options;
  const isDirectScope = scope === "my" || scope === "unassigned";

  const utils = trpc.useUtils();

  const pollInterval = usePollInterval(refetchInterval, { essential: true });
  const safetyInterval = usePollInterval(3 * 60_000);

  const query = trpc.leadInbox.list.useQuery(
    { source, scope },
    {
      refetchInterval: isDirectScope ? pollInterval : safetyInterval,
      refetchIntervalInBackground: false,
      staleTime: 5000,
    }
  );

  const latestQuery = trpc.leadInbox.latestChange.useQuery(
    { scope: scope === "branch" ? "branch" : "all", source },
    {
      enabled: !isDirectScope,
      refetchInterval: isDirectScope ? false : pollInterval,
      refetchIntervalInBackground: false,
      staleTime: 5000,
    }
  );

  const items = useMemo(() => query.data?.items ?? [], [query.data?.items]);

  const prevIdsRef = useRef<Set<string>>(new Set());
  const isFirstRun = useRef(true);

  const lastSeenUpdatedAtRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    lastSeenUpdatedAtRef.current = undefined;
  }, [source, scope]);

  useEffect(() => {
    if (isDirectScope || latestQuery.data === undefined) return;
    const currentLatest = latestQuery.data?.latestUpdatedAt ?? null;
    if (lastSeenUpdatedAtRef.current === undefined) {
      lastSeenUpdatedAtRef.current = currentLatest;
      return;
    }
    const hasChanged = currentLatest !== lastSeenUpdatedAtRef.current;
    if (hasChanged) {
      lastSeenUpdatedAtRef.current = currentLatest;
      query.refetch();
    }
  }, [isDirectScope, latestQuery.data, query]);

  useEffect(() => {
    if (!onNewLeads || items.length === 0) return;
    if (isFirstRun.current) {
      isFirstRun.current = false;
      prevIdsRef.current = new Set(items.map((i: any) => i.id));
      return;
    }
    const newItems = items.filter((i: any) => !prevIdsRef.current.has(i.id));
    if (newItems.length > 0) {
      onNewLeads(newItems);
    }
    prevIdsRef.current = new Set(items.map((i: any) => i.id));
  }, [items, onNewLeads]);

  const claimLeadMutation = trpc.leadInbox.claimLead.useMutation({
    onSuccess: () => {
      toast.success("상담 리드를 선점했습니다.");
      if (isDirectScope) {
        utils.leadInbox.list.invalidate();
      } else {
        utils.leadInbox.latestChange.invalidate();
      }
    },
    onError: (err) => {
      toast.error(err.message || "리드 선점에 실패했습니다.");
    },
  });

  const updateStageMutation = trpc.leadInbox.updateStage.useMutation({
    onSuccess: () => {
      toast.success("진행 단계가 변경되었습니다.");
      if (isDirectScope) {
        utils.leadInbox.list.invalidate();
      } else {
        utils.leadInbox.latestChange.invalidate();
      }
    },
    onError: (err) => {
      toast.error(err.message || "단계 변경에 실패했습니다.");
    },
  });

  const claimLead = useCallback(
    async (id: string) => {
      return await claimLeadMutation.mutateAsync({ id });
    },
    [claimLeadMutation]
  );

  const updateStage = useCallback(
    async (id: string, stage: string, note?: string) => {
      return await updateStageMutation.mutateAsync({ id, stage, note });
    },
    [updateStageMutation]
  );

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
  };
}
