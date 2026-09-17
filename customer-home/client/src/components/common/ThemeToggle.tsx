import React from "react";
import { useTheme } from "../../contexts/ThemeContext";
import { useI18n } from "@/lib/i18n/useI18n";

export function ThemeToggle() {
  const { t } = useI18n();
  let themeContext: ReturnType<typeof useTheme> | null = null;
  try {
    themeContext = useTheme();
  } catch {
    return null;
  }

  if (!themeContext?.toggleTheme) return null;

  const isDark = themeContext.theme === "dark";
  const { toggleTheme } = themeContext;

  return (
    <div
      role="group"
      aria-label={t("themeToggle.light") + " / " + t("themeToggle.dark")}
      data-theme-toggle="true"
      className="inline-flex items-center shrink-0 whitespace-nowrap rounded-md border border-border bg-background p-0.5 text-xs"
    >
      <button
        type="button"
        aria-pressed={!isDark}
        onClick={() => {
          if (isDark) toggleTheme();
        }}
        className={`px-2 py-1 rounded transition-colors whitespace-nowrap cursor-pointer ${
          !isDark
            ? "bg-foreground text-background font-semibold"
            : "bg-background text-foreground border-border hover:bg-muted"
        }`}
      >
        {t("themeToggle.light")}
      </button>
      <button
        type="button"
        aria-pressed={isDark}
        onClick={() => {
          if (!isDark) toggleTheme();
        }}
        className={`px-2 py-1 rounded transition-colors whitespace-nowrap cursor-pointer ${
          isDark
            ? "bg-foreground text-background font-semibold"
            : "bg-background text-foreground border-border hover:bg-muted"
        }`}
      >
        {t("themeToggle.dark")}
      </button>
    </div>
  );
}

export default ThemeToggle;

