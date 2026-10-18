import { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { isEmergencyExempt } from "@shared/featureFlagWiring";
import { usePollInterval, ADMIN_POLL_INTERVALS } from "@/lib/adminPolling";

interface FlagItem {
  key: string;
  isEnabled: boolean;
  disabledMessage?: string;
}

export function useFeatureFlags() {
  const query = trpc.featureFlags.publicFlags.useQuery(undefined, {
    refetchInterval: usePollInterval(ADMIN_POLL_INTERVALS.FEATURE_FLAGS),
    refetchIntervalInBackground: false,
    staleTime: 60000,
  });

  const isEmergency = Boolean(query.data?.isEmergency);
  const flags: FlagItem[] = query.data?.flags ?? [];

  const isEnabled = (key: string): boolean => {
    if (isEmergency && !isEmergencyExempt(key)) return false;
    const found = flags.find((f: FlagItem) => f.key === key);
    return found ? found.isEnabled : true;
  };

  const getMessage = (key: string): string => {
    const found = flags.find((f: FlagItem) => f.key === key);
    return found?.disabledMessage || "현재 시스템 점검 중입니다.";
  };

  const flagRecord = useMemo<Record<string, boolean>>(() => {
    const rec: Record<string, boolean> = {};
    for (const f of flags) {
      rec[f.key] = isEmergency && !isEmergencyExempt(f.key) ? false : f.isEnabled;
    }
    return rec;
  }, [flags, isEmergency]);

  return {
    isEmergency,
    flags,
    flagRecord,
    isEnabled,
    getMessage,
    isLoading: query.isLoading,
  };
}

