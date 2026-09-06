import { useEffect, useState, useCallback } from "react";
import { useI18n } from "@/lib/i18n/useI18n";

export interface PiiVisibilityGuardOptions {
  onHidden?: () => void;
  containerSelector?: string;
}

export function usePiiVisibilityGuard(options?: PiiVisibilityGuardOptions) {
  const [isBlurred, setIsBlurred] = useState(false);
  const { t } = useI18n();

  const applyBlur = useCallback(() => {
    setIsBlurred(true);
    options?.onHidden?.();
    const targets = document.querySelectorAll('[data-pii="true"]');
    targets.forEach((el) => {
      el.classList.add("pii-blurred");
    });
  }, [options]);

  const removeBlur = useCallback(() => {
    setIsBlurred(false);
    const targets = document.querySelectorAll('[data-pii="true"]');
    targets.forEach((el) => {
      el.classList.remove("pii-blurred");
    });
  }, []);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        applyBlur();
      } else if (document.visibilityState === "visible") {
        removeBlur();
      }
    };

    const handleWindowBlur = () => {
      applyBlur();
    };

    const handleWindowFocus = () => {
      removeBlur();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("focus", handleWindowFocus);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("focus", handleWindowFocus);
    };
  }, [applyBlur, removeBlur]);

  const overlayText = t("pii.clickToReveal", { defaultValue: "Click screen to reveal" });

  return {
    isBlurred,
    unblur: removeBlur,
    overlayText,
  };
}

export default usePiiVisibilityGuard;
