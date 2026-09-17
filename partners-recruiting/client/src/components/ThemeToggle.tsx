import { useTheme } from "../contexts/ThemeContext";

export function ThemeToggle() {
  let themeContext: ReturnType<typeof useTheme> | null = null;
  try {
    themeContext = useTheme();
  } catch {
    return null;
  }

  if (!themeContext?.toggleTheme) return null;

  const isDark = themeContext.theme === "dark";
  const label = isDark ? "라이트 모드" : "다크 모드";

  return (
    <button
      type="button"
      onClick={themeContext.toggleTheme}
      aria-pressed={isDark}
      className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-border bg-background text-foreground hover:bg-muted transition-colors cursor-pointer"
    >
      {label}
    </button>
  );
}

export default ThemeToggle;
