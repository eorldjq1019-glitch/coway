import { useCallback, useEffect, useState } from "react";

const STEPS = [1, 1.1, 1.2, 1.3] as const;
const STORAGE_KEY = "rental-home-text-scale";

export function useTextScale() {
  const [scale, setScale] = useState<number>(() => {
    try {
      const stored = Number(window.localStorage.getItem(STORAGE_KEY));
      return STEPS.includes(stored as (typeof STEPS)[number]) ? stored : 1;
    } catch {
      return 1;
    }
  });

  useEffect(() => {
    document.documentElement.style.setProperty("--dialog-text-scale", String(scale));
    try {
      window.localStorage.setItem(STORAGE_KEY, String(scale));
    } catch {
      /* ignore */
    }
  }, [scale]);

  const increase = useCallback(() => {
    setScale((current) => {
      const index = STEPS.indexOf(current as (typeof STEPS)[number]);
      return STEPS[Math.min(STEPS.length - 1, index + 1)];
    });
  }, []);

  const decrease = useCallback(() => {
    setScale((current) => {
      const index = STEPS.indexOf(current as (typeof STEPS)[number]);
      return STEPS[Math.max(0, index - 1)];
    });
  }, []);

  return {
    scale,
    increase,
    decrease,
    canIncrease: scale !== STEPS[STEPS.length - 1],
    canDecrease: scale !== STEPS[0],
  };
}
