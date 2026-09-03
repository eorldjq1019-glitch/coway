import React from "react";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";
import { useLocation } from "wouter";
import { useI18n } from "@/lib/i18n/useI18n";
import { cn } from "@/lib/utils";

interface ErrorFallbackProps {
  error: Error | null;
  onReset: () => void;
}

export function ErrorFallback({ error, onReset }: ErrorFallbackProps) {
  const { t, lang } = useI18n();
  const [, setLocation] = useLocation();

  const homePath = lang === "ko" ? "/" : `/${lang}/`;

  const handleGoHome = () => {
    onReset();
    setLocation(homePath);
  };

  return (
    <div className="flex items-center justify-center min-h-screen p-8 bg-background">
      <div className="flex flex-col items-center w-full max-w-2xl p-8 text-center">
        <AlertTriangle
          size={48}
          className="text-destructive mb-6 flex-shrink-0"
        />

        <h2 className="text-xl font-semibold mb-4 text-foreground">
          {t("error.boundary.title")}
        </h2>

        {import.meta.env.DEV && error?.stack && (
          <div className="p-4 w-full rounded bg-muted overflow-auto mb-6 text-left">
            <pre className="text-xs text-muted-foreground whitespace-break-spaces">
              {error.stack}
            </pre>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onReset}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg",
              "bg-primary text-primary-foreground",
              "hover:opacity-90 cursor-pointer"
            )}
          >
            <RotateCcw size={16} />
            {t("error.boundary.retry")}
          </button>

          <button
            type="button"
            onClick={handleGoHome}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg border border-border",
              "bg-secondary text-secondary-foreground",
              "hover:bg-accent cursor-pointer"
            )}
          >
            <Home size={16} />
            {t("error.boundary.home")}
          </button>
        </div>
      </div>
    </div>
  );
}
