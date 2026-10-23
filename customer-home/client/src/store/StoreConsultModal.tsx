import React, { useState, useEffect, useRef } from "react";
import { X, CheckCircle, AlertCircle } from "lucide-react";
import { useStoreUi } from "./StoreUiContext";
import { STORE_TEXT } from "./storeTexts";
import { validateConsultForm, buildStorePayload, consultErrorMessage, consultFingerprint } from "./storeConsultLogic";
import { useConsultKey } from "./useConsultKey";
import { useSheetFocusTrap } from "./useSheetFocusTrap";
import { getStoredReferralCode } from "@/hooks/useReferralAttribution";
import { trpc } from "@/lib/trpc";
import { gaLead } from "@/lib/ga4";

export function StoreConsultModal() {
  const { isConsultOpen, closeConsult, consultOptions, emptyCart } = useStoreUi();
  const consultKey = useConsultKey();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [consent, setConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [website, setWebsite] = useState("");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isDone, setIsDone] = useState(false);
  const firstInputRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useSheetFocusTrap(isConsultOpen, sheetRef, closeConsult);

  const categoriesQuery = trpc.store.categories.useQuery(undefined, { staleTime: 60000 });
  const rootCategories = (categoriesQuery.data || []).filter((c: any) => !c.parentId);
  const createConsultMutation = trpc.consultations.create.useMutation();

  useEffect(() => {
    if (isConsultOpen) {
      setIsDone(false);
      setServerError(null);
      setFormErrors({});
      setSelectedCategories(consultOptions?.categorySlug ? [consultOptions.categorySlug] : []);
      const t = setTimeout(() => firstInputRef.current?.focus(), 50);
      return () => clearTimeout(t);
    }
  }, [isConsultOpen, consultOptions]);

  if (!isConsultOpen) return null;

  const handleCategoryToggle = (slug: string) => {
    setSelectedCategories((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : prev.length < 5 ? [...prev, slug] : prev
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const values = { name, phone, note, consent, marketingConsent, interestCategories: selectedCategories, website };
    const validation = validateConsultForm(values);
    if (!validation.ok) { setFormErrors(validation.errors as Record<string, string>); return; }
    setFormErrors({});
    try {
      const fp = consultFingerprint(values, consultOptions?.items);
      const idempotencyKey = consultKey.keyFor(fp);
      const payload = buildStorePayload({
        values, intent: consultOptions?.intent, items: consultOptions?.items, monthlyTotal: consultOptions?.monthlyTotal,
        path: typeof window !== "undefined" ? window.location.pathname : "/", referralCode: getStoredReferralCode(), idempotencyKey,
      });
      const res = await createConsultMutation.mutateAsync(payload as any);
      consultKey.reset();
      setIsDone(true);
      if (consultOptions?.intent === "apply") emptyCart();
      if (res && (res as any).isDuplicate !== true && (res as any).id && (res as any).id !== "consultation-ok" && !website) {
        gaLead((res as any).id, "store_consult_modal");
      }
    } catch (err: unknown) {
      setServerError(consultErrorMessage(err));
    }
  };

  const getButtonText = () => {
    if (createConsultMutation.isPending) return STORE_TEXT.submitting;
    if (consultOptions?.intent === "apply") return STORE_TEXT.btnApply;
    if (consultOptions?.intent === "purchase") return STORE_TEXT.btnPurchase;
    return STORE_TEXT.btnConsult;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-black/60 transition-opacity" onClick={closeConsult} aria-hidden="true" />
      <div ref={sheetRef} className="relative w-full max-w-lg bg-background rounded-t-2xl md:rounded-lg border border-border shadow-[0_4px_16px_rgba(0,0,0,0.12)] max-h-[90vh] overflow-y-auto p-5 z-10 hd2-consult-sheet">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <h2 className="text-lg font-bold text-foreground">{STORE_TEXT.modalTitle}</h2>
          <button type="button" onClick={closeConsult} className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center text-muted-foreground hover:text-foreground" aria-label={STORE_TEXT.close}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {isDone ? (
          <div className="py-8 flex flex-col items-center text-center gap-3">
            <CheckCircle className="w-12 h-12 text-foreground" />
            <h3 className="text-base font-bold text-foreground">{STORE_TEXT.consultCompleteTitle}</h3>
            <p className="text-xs text-muted-foreground max-w-xs">{STORE_TEXT.consultCompleteDesc}</p>
            <p className="text-[11px] text-muted-foreground/80 max-w-xs">{STORE_TEXT.consultOperatingNotice}</p>
            <button type="button" onClick={closeConsult} className="mt-4 px-6 h-11 bg-primary text-primary-foreground text-sm font-semibold rounded-lg">
              {STORE_TEXT.close}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="py-4 space-y-4">
            {serverError && (
              <div className="p-3 bg-background border border-destructive rounded-lg flex items-start gap-2 text-xs text-destructive">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{serverError}</span>
              </div>
            )}
            <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" className="hidden" />

            <div>
              <label htmlFor="store-consult-name" className="block text-xs font-semibold text-foreground mb-1">{STORE_TEXT.nameLabel}</label>
              <input id="store-consult-name" ref={firstInputRef} type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={STORE_TEXT.namePlaceholder} maxLength={20} className="w-full h-11 px-3 border border-border rounded-lg text-sm bg-background text-foreground" />
              {formErrors.name && <p className="text-xs text-destructive mt-1">{formErrors.name}</p>}
            </div>

            <div>
              <label htmlFor="store-consult-phone" className="block text-xs font-semibold text-foreground mb-1">{STORE_TEXT.phoneLabel}</label>
              <input id="store-consult-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={STORE_TEXT.phonePlaceholder} className="w-full h-11 px-3 border border-border rounded-lg text-sm bg-background text-foreground" />
              {formErrors.phone && <p className="text-xs text-destructive mt-1">{formErrors.phone}</p>}
            </div>

            {rootCategories.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">{STORE_TEXT.interestLabel} <span className="text-muted-foreground font-normal">({STORE_TEXT.interestMaxHint})</span></label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {rootCategories.map((cat: any) => {
                    const isSelected = selectedCategories.includes(cat.slug);
                    return (
                      <button key={cat.slug} type="button" aria-pressed={isSelected} onClick={() => handleCategoryToggle(cat.slug)} className={`px-3 py-1.5 text-xs rounded-lg border min-h-[44px] flex items-center justify-center ${isSelected ? "border-[#ea580c] text-[#c2410c] font-semibold" : "border-border text-foreground hover:bg-accent"}`}>
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">{STORE_TEXT.noteLabel}</label>
              <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder={STORE_TEXT.notePlaceholder} maxLength={40} className="w-full h-11 px-3 border border-border rounded-lg text-sm bg-background text-foreground" />
            </div>

            <div className="pt-2 border-t border-border/60 space-y-2">
              <label className="flex items-center gap-2 cursor-pointer min-h-[44px]">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="w-4 h-4 rounded border-border" />
                <span className="text-xs text-foreground font-medium flex-1">{STORE_TEXT.privacyConsent}</span>
                <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground underline">{STORE_TEXT.viewPrivacyTerms}</a>
              </label>
              {formErrors.consent && <p className="text-xs text-destructive">{formErrors.consent}</p>}

              <label className="flex items-center gap-2 cursor-pointer min-h-[44px]">
                <input type="checkbox" checked={marketingConsent} onChange={(e) => setMarketingConsent(e.target.checked)} className="w-4 h-4 rounded border-border" />
                <span className="text-xs text-muted-foreground">{STORE_TEXT.marketingConsent}</span>
              </label>
            </div>

            <button type="submit" disabled={!consent || createConsultMutation.isPending} className="w-full h-12 rounded-lg bg-primary text-primary-foreground font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed mt-4 active:scale-[.98] transition-transform duration-75">
              {getButtonText()}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default StoreConsultModal;
