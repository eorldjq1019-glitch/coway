import { trpc } from "@/lib/trpc";

export function useFeatureFlags() {
  const query = trpc.featureFlags.publicFlags.useQuery(undefined, {
    refetchInterval: 30000,
    staleTime: 15000,
  });

  const isEmergency = query.data?.isEmergency ?? false;
  const flags = query.data?.flags ?? [];

  const isEnabled = (key: string): boolean => {
    if (isEmergency && key !== "emergency_killswitch") return false;
    const found = flags.find(f => f.key === key);
    return found ? found.isEnabled : true;
  };

  const getMessage = (key: string): string => {
    const found = flags.find(f => f.key === key);
    return found?.disabledMessage || "현재 시스템 점검 중입니다.";
  };

  return {
    isEmergency,
    flags,
    isEnabled,
    getMessage,
    isLoading: query.isLoading,
  };
}
