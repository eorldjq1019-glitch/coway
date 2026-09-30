import React, { useState, useEffect, useRef } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { useHomeProducts } from "@/hooks/useHomeProducts";
import { formatPhoneInput } from "@/lib/phone";
import { toast } from "sonner";
import { PROMO, PromoCategoryKey } from "./promoContent";
import { usePromoSubmit, resolveProductIds } from "./usePromoSubmit";

interface PromoBarFormProps {
  firstFieldRef?: React.RefObject<HTMLInputElement | null>;
  expanded?: boolean;
  selectedProductId?: string;
  selectedCategorySlug?: PromoCategoryKey;
  onSuccess?: () => void;
}

export function PromoBarForm({
  firstFieldRef,
  expanded,
  selectedProductId,
  selectedCategorySlug,
  onSuccess,
}: PromoBarFormProps) {
  const { t } = useI18n();
  const { products = [] } = useHomeProducts();
  const localRef = useRef<HTMLInputElement>(null);
  const ref = firstFieldRef ?? localRef;

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState<PromoCategoryKey | "">(
    selectedCategorySlug || ""
  );
  const [consent, setConsent] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [website, setWebsite] = useState("");

  useEffect(() => {
    if (expanded) {
      ref.current?.focus();
    }
  }, [expanded, ref]);

  useEffect(() => {
    if (selectedCategorySlug) {
      setCategory(selectedCategorySlug);
    }
  }, [selectedCategorySlug]);

  const { submit, fieldErrors, isPending } = usePromoSubmit({
    onSuccess: () => {
      setName("");
      setPhone("");
      setWebsite("");
      setConsent(false);
      setMarketing(false);
      onSuccess?.();
    },
    onError: () => {
      toast.error(t("promo.error"));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const productIds = resolveProductIds(category, products, selectedProductId);
    submit({
      name,
      phone,
      productIds,
      consent,
      marketing,
      website,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-3">
      {/* Honeypot field */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        <div>
          <input
            ref={ref}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("promo.bar.name")}
            aria-label={t("promo.bar.name")}
            className={`w-full px-3 py-2 text-xs sm:text-sm rounded-md border bg-white text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] ${
              fieldErrors.name ? "border-destructive ring-1 ring-destructive" : "border-[var(--border)]"
            }`}
          />
        </div>

        <div>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
            placeholder={t("promo.bar.phone")}
            aria-label={t("promo.bar.phone")}
            className={`w-full px-3 py-2 text-xs sm:text-sm rounded-md border bg-white text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] ${
              fieldErrors.phone ? "border-destructive ring-1 ring-destructive" : "border-[var(--border)]"
            }`}
          />
        </div>

        <div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as PromoCategoryKey | "")}
            aria-label={t("promo.bar.product")}
            className="w-full px-3 py-2 text-xs sm:text-sm rounded-md border border-[var(--border)] bg-white text-[var(--foreground)]"
          >
            <option value="">{t("promo.bar.product")}</option>
            {PROMO.productOrder.map((slug) => (
              <option key={slug} value={slug}>
                {t(`promo.category.${slug}`)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <button
            type="submit"
            disabled={isPending}
            className="w-full h-full min-h-[38px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-full bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
          >
            {isPending ? "..." : t("promo.bar.submit")}
          </button>
        </div>
      </div>

      <div className="space-y-1.5 pt-1 text-xs text-white/90">
        <div className="flex items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              id="promo-consent"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="rounded border-white/40 text-primary focus:ring-primary"
            />
            <span className={fieldErrors.consent ? "text-red-300 font-medium" : "text-white/90"}>
              {t("promo.bar.required")} {t("promo.bar.consent")}
            </span>
          </label>
          <a
            href="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-white text-[11px] text-white/80 shrink-0"
          >
            {t("promo.bar.privacyDetail")}
          </a>
        </div>

        <div className="flex items-center">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              id="promo-marketing"
              checked={marketing}
              onChange={(e) => setMarketing(e.target.checked)}
              className="rounded border-white/40 text-primary focus:ring-primary"
            />
            <span className="text-white/90">
              {t("promo.bar.marketing")}
            </span>
          </label>
        </div>
      </div>
    </form>
  );
}
