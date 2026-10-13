import React from "react";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";

export const FlagContext = React.createContext<(key: string) => boolean>(() => true);

export function FlagProvider({ children }: { children: React.ReactNode }) {
  const { isEnabled } = useFeatureFlags();
  return <FlagContext.Provider value={isEnabled}>{children}</FlagContext.Provider>;
}

export function useFlag(key: string): boolean {
  return React.useContext(FlagContext)(key);
}