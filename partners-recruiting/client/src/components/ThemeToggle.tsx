import { useTheme } from "../contexts/ThemeContext";

export function ThemeToggle() {
  let themeContext: ReturnType<typeof useTheme> | null = null;
  try {
    themeContext = useTheme();
  } catch {
    return null;
  }

  if (!themeContext?.toggleTheme) return null;

  const { theme, toggleTheme } = themeContext;
  const isDark = theme === "dark";

  return (
    <div
      role="group"
      aria-label="테마"
      data-testid="theme-toggle"
      className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5"
    >
      <button
        type="button"
        onClick={() => {
          if (isDark) toggleTheme();
        }}
        aria-pressed={!isDark}
        className={`text-xs font-semibold px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
          !isDark ? "bg-foreground text-background" : "bg-background text-foreground hover:bg-muted"
        }`}
      >
        라이트
      </button>
      <button
        type="button"
        onClick={() => {
          if (!isDark) toggleTheme();
        }}
        aria-pressed={isDark}
        className={`text-xs font-semibold px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
          isDark ? "bg-foreground text-background" : "bg-background text-foreground hover:bg-muted"
        }`}
      >
        다크
      </button>
    </div>
  );
}

export default ThemeToggle;
