import React, { useState, useEffect } from "react";
import { Sparkles, ArrowRight, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { Button } from "@/components/ui/button";

const STORAGE_KEY = "coway_quiz_dismissed";

interface QuizEntryCardProps {
  onStartQuiz: () => void;
}

export function QuizEntryCard({ onStartQuiz }: QuizEntryCardProps) {
  const { t } = useI18n();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      const isDismissed = localStorage.getItem(STORAGE_KEY) === "true";
      setDismissed(isDismissed);
    } catch {
      setDismissed(false);
    }
  }, []);

  if (dismissed) return null;

  const handleStart = () => {
    try {
      if (typeof window !== "undefined" && (window as any).__trackAnalyticsEvent) {
        (window as any).__trackAnalyticsEvent("quiz_start", { source: "entry_card" });
      }
    } catch {}
    onStartQuiz();
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      localStorage.setItem(STORAGE_KEY, "true");
    } catch {}
    setDismissed(true);
  };

  return (
    <div
      data-component="quiz-entry-card"
      className="relative overflow-hidden rounded-xl border border-primary/20 bg-card p-4 shadow-sm transition-all hover:border-primary/40 cursor-pointer mb-3"
      onClick={handleStart}
      role="button"
      tabIndex={0}
      aria-label={t("quiz.entry.title", { defaultValue: "30초 우리 집 진단" })}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Sparkles size={20} />
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-bold text-sm text-foreground">
              <span>{t("quiz.entry.title", { defaultValue: "30초 우리 집 진단" })}</span>
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                {t("quiz.entry.badge", { defaultValue: "맞춤 추천" })}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {t("quiz.entry.desc", { defaultValue: "가족 수와 공간에 딱 맞는 가전 조합을 찾아보세요" })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-8 gap-1 text-xs font-semibold text-primary hover:text-primary hover:bg-primary/10 px-2"
            onClick={handleStart}
          >
            <span>{t("quiz.entry.btn", { defaultValue: "시작하기" })}</span>
            <ArrowRight size={14} />
          </Button>
          <button
            type="button"
            onClick={handleDismiss}
            className="text-muted-foreground hover:text-foreground p-1"
            aria-label="닫기"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default QuizEntryCard;
