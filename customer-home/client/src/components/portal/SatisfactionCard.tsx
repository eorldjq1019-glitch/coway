import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { Star, CheckCircle, Send, Loader2 } from "lucide-react";

export interface SatisfactionCardProps {
  consultationId?: string;
  portalToken?: string;
  onSubmitted?: () => void;
}

export const SatisfactionCard: React.FC<SatisfactionCardProps> = ({
  consultationId,
  portalToken,
  onSubmitted,
}) => {
  const { t } = useI18n();
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);

  const existingSurvey = trpc.appointments.getSatisfaction.useQuery(
    { portalToken: portalToken || "" },
    { enabled: Boolean(portalToken), retry: false }
  );

  const submitMut = trpc.appointments.submitSatisfaction.useMutation({
    onSuccess: () => {
      setIsSubmitted(true);
      onSubmitted?.();
    },
  });

  if (existingSurvey.data || isSubmitted) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4 text-center">
        <CheckCircle className="mx-auto h-6 w-6 text-emerald-400" />
        <h4 className="mt-1 text-xs font-bold text-emerald-300">{t("satisfaction.alreadySubmittedTitle")}</h4>
        <p className="text-[11px] text-slate-400">{t("satisfaction.alreadySubmittedDesc")}</p>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!portalToken) return;
    submitMut.mutate({
      portalToken,
      rating,
      comment: comment.trim() || undefined,
    });
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 shadow-sm backdrop-blur-sm">
      <div className="text-center">
        <h4 className="text-xs font-bold text-slate-200">{t("satisfaction.title")}</h4>
        <p className="mt-0.5 text-[11px] text-slate-400">{t("satisfaction.subtitle")}</p>
      </div>

      <form onSubmit={handleSubmit} className="mt-3 space-y-3">
        {/* 별점 선택 */}
        <div className="flex justify-center gap-1.5">
          {[1, 2, 3, 4, 5].map((star) => {
            const active = (hoverRating || rating) >= star;
            return (
              <button
                type="button"
                key={star}
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(0)}
                onClick={() => setRating(star)}
                aria-label={`${star}점`}
                className="p-1 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded"
              >
                <Star
                  className={`h-5 w-5 ${
                    active ? "fill-amber-400 text-amber-400" : "text-slate-600"
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* 한 줄 의견 입력 */}
        <div className="flex gap-2">
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t("satisfaction.commentPlaceholder")}
            maxLength={100}
            className="flex-1 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitMut.isPending}
            className="flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {submitMut.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
            <span>{t("satisfaction.submitBtn")}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
export default SatisfactionCard;
