import { useRef, useCallback } from "react";
import { nextConsultKey, generateUuid } from "./storeConsultLogic";

export function useConsultKey(uuidFn: () => string = generateUuid) {
  const stateRef = useRef<{ key: string; fp: string } | null>(null);

  const keyFor = useCallback(
    (fp: string): string => {
      const key = nextConsultKey(stateRef.current, fp, uuidFn);
      stateRef.current = { key, fp };
      return key;
    },
    [uuidFn]
  );

  const reset = useCallback((): void => {
    stateRef.current = null;
  }, []);

  return { keyFor, reset };
}
