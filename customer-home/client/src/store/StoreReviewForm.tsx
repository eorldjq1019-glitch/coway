import React, { useState, useRef } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { STORE_TEXT } from "./storeTexts";
import { reviewFormErrors } from "./storeReviewForm.logic";

interface StoreReviewFormProps {
  productId: string;
  onDone?: () => void;
}

export function StoreReviewForm({ productId, onDone }: StoreReviewFormProps) {
  const reqRef = useRef<{ key: string; fp: string } | null>(null);
  const [rating, setRating] = useState<number>(5);
  const [authorName, setAuthorName] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [option, setOption] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const submitMutation = trpc.store.submitReview.useMutation({
    onSuccess: () => {
      reqRef.current = null;
      setIsSuccess(true);
      setRating(5);
      setAuthorName("");
      setTitle("");
      setBody("");
      setOption("");
      setConsent(false);
      setWebsite("");
      setErrorMessage(null);
      if (onDone) onDone();
    },
    onError: (err) => setErrorMessage(err.message || STORE_TEXT.generalError),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const errorKeys = reviewFormErrors({ rating, authorName, body, consent });
    if (errorKeys.length > 0) {
      setErrorMessage(STORE_TEXT[errorKeys[0]]);
      return;
    }
    const fp = `${productId}:${rating}:${title.trim()}:${body.trim()}`;
    if (!reqRef.current || reqRef.current.fp !== fp) {
      reqRef.current = { key: crypto.randomUUID(), fp };
    }
    submitMutation.mutate({
      requestId: reqRef.current.key,
      productId,
      rating,
      authorName: authorName.trim(),
      title: title.trim() || undefined,
      body: body.trim(),
      option: option.trim() || undefined,
      consent: true,
      website: website || undefined,
    });
  };

  const isSubmitting = submitMutation.isPending;

  return (
    <form onSubmit={handleSubmit} className="p-5 rounded-lg border border-border bg-card flex flex-col gap-4 text-xs">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <h4 className="text-sm font-bold text-foreground">{STORE_TEXT.reviewFormTitle}</h4>
      </div>
      {isSuccess && (
        <div className="p-3 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-medium">
          {STORE_TEXT.reviewSubmitSuccess}
        </div>
      )}
      {errorMessage && (
        <div className="p-3 rounded bg-destructive/10 text-destructive font-medium">{errorMessage}</div>
      )}

      <div className="flex flex-col gap-1.5">
        <label className="font-semibold text-foreground">{STORE_TEXT.reviewRatingLabel}</label>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((num) => (
            <button
              key={num}
              type="button"
              aria-label={STORE_TEXT.reviewRatingAria(num)}
              className="w-[44px] h-[44px] flex items-center justify-center rounded hover:bg-muted/40 transition-colors"
              onClick={() => setRating(num)}
              disabled={isSubmitting}
            >
              <Star className={`w-6 h-6 ${num <= rating ? "fill-[#ea580c] text-[#ea580c]" : "text-muted-foreground/40"}`} />
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="font-semibold text-foreground">{STORE_TEXT.reviewAuthorLabel}</label>
          <input
            type="text"
            value={authorName}
            maxLength={20}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder={STORE_TEXT.reviewAuthorPlaceholder}
            className="h-9 px-3 rounded border border-input bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            disabled={isSubmitting}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="font-semibold text-foreground">{STORE_TEXT.reviewOptionLabel}</label>
          <input
            type="text"
            value={option}
            maxLength={60}
            onChange={(e) => setOption(e.target.value)}
            placeholder={STORE_TEXT.reviewOptionPlaceholder}
            className="h-9 px-3 rounded border border-input bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            disabled={isSubmitting}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="font-semibold text-foreground">{STORE_TEXT.reviewTitleLabel}</label>
        <input
          type="text"
          value={title}
          maxLength={40}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={STORE_TEXT.reviewTitlePlaceholder}
          className="h-9 px-3 rounded border border-input bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          disabled={isSubmitting}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label className="font-semibold text-foreground">{STORE_TEXT.reviewBodyLabel}</label>
          <span className="text-[11px] text-muted-foreground">{body.length} / 1000</span>
        </div>
        <textarea
          value={body}
          maxLength={1000}
          rows={4}
          onChange={(e) => setBody(e.target.value)}
          placeholder={STORE_TEXT.reviewBodyPlaceholder}
          className="p-3 rounded border border-input bg-background text-foreground resize-none focus:outline-none focus:ring-1 focus:ring-primary"
          disabled={isSubmitting}
        />
      </div>

      <input
        type="text"
        tabIndex={-1}
        aria-hidden="true"
        autoComplete="off"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        style={{ display: "none" }}
      />

      <label className="flex items-start gap-2 cursor-pointer pt-1">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 rounded border-input"
          disabled={isSubmitting}
        />
        <span className="text-[11px] text-muted-foreground leading-snug">{STORE_TEXT.reviewConsentText}</span>
      </label>

      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={isSubmitting} className="h-9 px-5 text-xs font-semibold">
          {isSubmitting ? STORE_TEXT.reviewSubmittingBtn : STORE_TEXT.reviewSubmitBtn}
        </Button>
      </div>
    </form>
  );
}

export default StoreReviewForm;
