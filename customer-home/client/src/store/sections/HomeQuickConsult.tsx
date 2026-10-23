import React, { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { gaLead } from "@/lib/ga4";
import { STORE_TEXT } from "../storeTexts";
import { validateConsultForm, buildStorePayload, consultErrorMessage, consultFingerprint } from "../storeConsultLogic";
import { useConsultKey } from "../useConsultKey";
import { getStoredReferralCode } from "@/hooks/useReferralAttribution";

export function HomeQuickConsult() {
  const consultKey = useConsultKey();
  const { data: tree } = trpc.store.categories.useQuery();
  const rootCategories = (tree || []).filter((c) => !c.parentId && c.visible !== false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  const createMutation = trpc.consultations.create.useMutation();

  const handleToggleCat = (slug: string) => {
    setSelectedCats((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : prev.length < 5 ? [...prev, slug] : prev
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError("");

    const values = {
      name,
      phone,
      note,
      consent,
      interestCategories: selectedCats,
    };

    const validation = validateConsultForm(values);
    if (!validation.ok) {
      setErrors(validation.errors as Record<string, string>);
      return;
    }
    setErrors({});

    try {
      const fp = consultFingerprint(values);
      const idempotencyKey = consultKey.keyFor(fp);
      const payload = buildStorePayload({
        values,
        intent: "consult",
        path: typeof window !== "undefined" ? window.location.pathname : "/",
        referralCode: getStoredReferralCode(),
        idempotencyKey,
      });
      const res = await createMutation.mutateAsync(payload as any);
      consultKey.reset();
      setIsSuccess(true);
      if (res && (res as any).isDuplicate !== true && (res as any).id && (res as any).id !== "consultation-ok") {
        gaLead((res as any).id, "home_quick_consult");
      }
    } catch (err) {
      setServerError(consultErrorMessage(err));
    }
  };

  if (isSuccess) {
    return (
      <section className="mb-12 p-8 rounded-lg border border-primary/20 bg-primary/5 text-center flex flex-col items-center gap-3">
        <CheckCircle2 className="w-10 h-10 text-primary" />
        <h3 className="text-lg font-bold text-foreground">{STORE_TEXT.consultCompleteTitle}</h3>
        <p className="text-xs text-muted-foreground">{STORE_TEXT.consultCompleteDesc}</p>
        <p className="text-[11px] text-muted-foreground/80">{STORE_TEXT.consultOperatingNotice}</p>
      </section>
    );
  }

  return (
    <section className="mb-12 p-6 md:p-8 rounded-lg border border-border bg-card shadow-sm">
      <div className="mb-6">
        <h2 className="text-xl md:text-2xl font-bold text-foreground mb-1">{STORE_TEXT.quickConsultTitle}</h2>
        <p className="text-xs text-muted-foreground">{STORE_TEXT.quickConsultSubtitle}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1">
              {STORE_TEXT.nameLabel}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={STORE_TEXT.namePlaceholder}
              className="w-full px-3 py-2 text-sm bg-background border border-border rounded-md focus:outline-none focus:border-primary min-h-[44px]"
            />
            {errors.name && <p className="text-[11px] text-destructive mt-1">{errors.name}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground mb-1">
              {STORE_TEXT.phoneLabel}
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={STORE_TEXT.phonePlaceholder}
              className="w-full px-3 py-2 text-sm bg-background border border-border rounded-md focus:outline-none focus:border-primary min-h-[44px]"
            />
            {errors.phone && <p className="text-[11px] text-destructive mt-1">{errors.phone}</p>}
          </div>
        </div>

        {rootCategories.length > 0 && (
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1.5">
              {STORE_TEXT.interestLabel} ({STORE_TEXT.interestMaxHint})
            </label>
            <div className="flex flex-wrap gap-2">
              {rootCategories.map((cat) => {
                const isSelected = selectedCats.includes(cat.slug);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleToggleCat(cat.slug)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors min-h-[44px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[var(--foreground)] focus-visible:outline-offset-2 ${
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:border-primary/60"
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
            {errors.interestCategories && (
              <p className="text-[11px] text-destructive mt-1">{errors.interestCategories}</p>
            )}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-foreground mb-1">
            {STORE_TEXT.noteLabel}
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={STORE_TEXT.notePlaceholder}
            className="w-full px-3 py-2 text-sm bg-background border border-border rounded-md focus:outline-none focus:border-primary min-h-[44px]"
          />
          {errors.note && <p className="text-[11px] text-destructive mt-1">{errors.note}</p>}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <input
            id="quick-consent"
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
          />
          <label htmlFor="quick-consent" className="text-xs text-foreground cursor-pointer select-none">
            {STORE_TEXT.privacyConsent}
          </label>
        </div>
        {errors.consent && <p className="text-[11px] text-destructive">{errors.consent}</p>}
        {serverError && <p className="text-xs text-destructive">{serverError}</p>}

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="w-full md:w-auto px-8 py-3 rounded-md bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 active:scale-[.98] transition-transform duration-75 min-h-[44px]"
        >
          {createMutation.isPending ? STORE_TEXT.submitting : STORE_TEXT.consultApply}
        </button>
      </form>
    </section>
  );
}

export default HomeQuickConsult;
