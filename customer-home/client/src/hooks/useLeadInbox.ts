import { useEffect, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";

export interface UseLeadInboxOptions {
  onNewLeads?: (leads: any[]) => void;
  enabled?: boolean;
}

export function useLeadInbox(options: UseLeadInboxOptions = {}) {
  const { onNewLeads, enabled = true } = options;
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [pollInterval, setPollInterval] = useState<number>(3000);
  const isInitialRef = useRef(true);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        setPollInterval(30000);
      } else {
        setPollInterval(3000);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const query = trpc.leadInbox.consultationRequestsSince.useQuery(
    { updatedAfter: cursor },
    {
      enabled,
      refetchInterval: pollInterval,
      refetchOnWindowFocus: true,
    }
  );

  useEffect(() => {
    if (query.data?.items && query.data.timestamp) {
      if (!isInitialRef.current && query.data.items.length > 0) {
        onNewLeads?.(query.data.items);
      }
      isInitialRef.current = false;
      setCursor(query.data.timestamp);
    }
  }, [query.data, onNewLeads]);

  return {
    leads: query.data?.items ?? [],
    cursor,
    pollInterval,
    refetch: query.refetch,
    isLoading: query.isLoading,
  };
}
