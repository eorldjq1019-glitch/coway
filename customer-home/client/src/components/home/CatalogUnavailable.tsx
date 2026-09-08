import React from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";

interface CatalogUnavailableProps {
  onRetry?: () => void;
  className?: string;
}

export function CatalogUnavailable({ onRetry, className = "" }: CatalogUnavailableProps) {
  const { t } = useI18n();

  return (
    <div
      role="alert"
      className={`w-full bg-amber-500/10 border-b border-amber-500/30 text-amber-900 dark:text-amber-200 px-4 py-3 flex items-center justify-between gap-3 text-sm z-50 ${className}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
        <span className="break-keep leading-tight">
          {t("home.catalogUnavailable.message", {
            defaultValue: "상품 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요",
          })}
        </span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-amber-500 hover:bg-amber-600 text-white font-medium text-xs transition-colors shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-3 h-3" />
          <span>{t("home.catalogUnavailable.retry", { defaultValue: "다시 시도" })}</span>
        </button>
      )}
    </div>
  );
}

export default CatalogUnavailable;
