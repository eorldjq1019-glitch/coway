import { useRef, useCallback } from "react";

export interface RequestKeyEntry {
  key: string;
  fp: string;
}

export function nextRequestKey(
  prev: RequestKeyEntry | null | undefined,
  fp: string,
  uuid: () => string = () => crypto.randomUUID()
): RequestKeyEntry {
  if (prev && prev.fp === fp) {
    return prev;
  }
  return {
    key: uuid(),
    fp,
  };
}

export function useRequestKey() {
  const ref = useRef<RequestKeyEntry | null>(null);

  const keyFor = useCallback((fp: string): string => {
    ref.current = nextRequestKey(ref.current, fp);
    return ref.current.key;
  }, []);

  const reset = useCallback(() => {
    ref.current = null;
  }, []);

  return { keyFor, reset };
}
