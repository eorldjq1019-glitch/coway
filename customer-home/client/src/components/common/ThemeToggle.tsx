import React from "react";
import { Sun, Moon } from "lucide-react";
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
    <button
      type="button"
      onClick={() => toggleTheme()}
      aria-label={isDark ? t("themeToggle.light") : t("themeToggle.dark")}
      title={isDark ? t("themeToggle.light") : t("themeToggle.dark")}
      aria-pressed={isDark}
      data-theme-toggle="true"
      className="h-9 w-9 rounded-full border border-border bg-background text-foreground hover:bg-muted inline-flex items-center justify-center transition-colors"
    >
      {isDark ? <Moon size={16} /> : <Sun size={16} />}
    </button>
  );
}

export default ThemeToggle;


