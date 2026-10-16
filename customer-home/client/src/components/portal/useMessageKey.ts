import { useRef, useCallback } from "react";
import { generateUuid } from "@/store/storeConsultLogic";

export function nextMessageKey(
  prev: { key: string; text: string } | null | undefined,
  text: string,
  uuid: string | (() => string) = generateUuid
): string {
  const trimmed = (text || "").trim();
  if (prev && prev.text === trimmed) {
    return prev.key;
  }
  return typeof uuid === "function" ? uuid() : uuid;
}

export function useMessageKey(uuidFn: () => string = generateUuid) {
  const stateRef = useRef<{ key: string; text: string } | null>(null);

  const keyFor = useCallback(
    (text: string): string => {
      const trimmed = text.trim();
      const key = nextMessageKey(stateRef.current, trimmed, uuidFn);
      stateRef.current = { key, text: trimmed };
      return key;
    },
    [uuidFn]
  );

  const reset = useCallback((): void => {
    stateRef.current = null;
  }, []);

  return { keyFor, reset };
}

