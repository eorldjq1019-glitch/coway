import { useCallback, useEffect, useRef, useState } from "react";

export function useBarState() {
  const [expanded, setExpanded] = useState(false);
  const [done, setDone] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const expand = useCallback(() => {
    setExpanded(true);
  }, []);

  const collapse = useCallback(() => {
    setExpanded(false);
  }, []);

  const toggle = useCallback(() => {
    setExpanded((prev) => !prev);
  }, []);

  const reset = useCallback(() => {
    clearTimer();
    setExpanded(false);
    setDone(false);
  }, [clearTimer]);

  const markSuccess = useCallback(() => {
    clearTimer();
    setExpanded(false);
    setDone(true);
    timerRef.current = setTimeout(() => {
      setDone(false);
      timerRef.current = null;
    }, 5000);
  }, [clearTimer]);

  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, [clearTimer]);

  return {
    expanded,
    done,
    expand,
    collapse,
    toggle,
    reset,
    markSuccess,
  };
}
