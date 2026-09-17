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
  const label = isDark
    ? t("themeToggle.light", { defaultValue: "라이트 모드" })
    : t("themeToggle.dark", { defaultValue: "다크 모드" });

  return (
    <button
      type="button"
      data-theme-toggle="true"
      onClick={themeContext.toggleTheme}
      aria-pressed={isDark}
      className="text-xs font-semibold px-2.5 py-1 rounded border border-slate-700 bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
    >
      {label}
    </button>
  );
}

export default ThemeToggle;
