import { useRef, useCallback } from "react";

function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function useMessageKey(uuidFn: () => string = generateUuid) {
  const stateRef = useRef<{ key: string; text: string } | null>(null);

  const keyFor = useCallback(
    (text: string): string => {
      const trimmed = text.trim();
      if (stateRef.current && stateRef.current.text === trimmed) {
        return stateRef.current.key;
      }
      const key = uuidFn();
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
