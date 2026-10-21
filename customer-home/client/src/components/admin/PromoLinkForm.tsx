import React, { useState, useMemo } from "react";
import { Copy, Check, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { generateLandingSlug } from "@/components/promo/landingSlug";
import { PROMO_LINK_TEXTS } from "@/lib/promoLinkTexts";

export interface PromoLinkFormProps {
  className?: string;
  onSuccess?: () => void;
}

const buildUrl = (s: string, src: string, med: string, camp: string) => {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://coway.cowaygoodlife.kr";
  const p = new URLSearchParams();
  if (src.trim()) p.set("utm_source", src.trim().toLowerCase());
  if (med.trim()) p.set("utm_medium", med.trim().toLowerCase());
  if (camp.trim()) p.set("utm_campaign", camp.trim().toLowerCase());
  const qs = p.toString();
  return `${origin}/p/${s}${qs ? `?${qs}` : ""}`;
};

export const PromoLinkForm: React.FC<PromoLinkFormProps> = ({ className = "", onSuccess }) => {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState(() => generateLandingSlug());
  const [source, setSource] = useState("");
  const [medium, setMedium] = useState("");
  const [campaign, setCampaign] = useState("");
  const [copied, setCopied] = useState(false);

  const createMutation = trpc.promoLink.create.useMutation();
  const generatedUrl = useMemo(() => buildUrl(slug, source, medium, campaign), [slug, source, medium, campaign]);

  const handleCopyAndSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return toast.error(PROMO_LINK_TEXTS.nameRequired);
    if (trimmed.length > 40) return toast.error(PROMO_LINK_TEXTS.nameLengthError);

    const payload = {
      name: trimmed,
      slug,
      utmSource: source.trim().toLowerCase() || undefined,
      utmMedium: medium.trim().toLowerCase() || undefined,
      utmCampaign: campaign.trim().toLowerCase() || undefined,
    };
    let targetUrl = generatedUrl;

    try {
      await createMutation.mutateAsync(payload);
    } catch (err: any) {
      const isConflict = err?.data?.code === "CONFLICT" || err?.message?.includes("CONFLICT") || err?.message?.includes("이미 사용 중");
      const isNameConflict = err?.message?.includes("같은 이름");

      if (isConflict && !isNameConflict) {
        const newSlug = generateLandingSlug();
        setSlug(newSlug);
        targetUrl = buildUrl(newSlug, source, medium, campaign);
        try {
          await createMutation.mutateAsync({ ...payload, slug: newSlug });
        } catch (retryErr: any) {
          return toast.error(retryErr?.message || PROMO_LINK_TEXTS.saveFail);
        }
      } else {
        return toast.error(err?.message || PROMO_LINK_TEXTS.saveFail);
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(targetUrl).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }

    toast.success(PROMO_LINK_TEXTS.saveSuccess);
    setName(""); setSource(""); setMedium(""); setCampaign("");
    setSlug(generateLandingSlug());
    onSuccess?.();
  };

  return (
    <form onSubmit={handleCopyAndSave} className={`space-y-4 ${className}`}>
      <div>
        <label className="block text-[11px] font-semibold text-[var(--admin-text-muted)]">{PROMO_LINK_TEXTS.nameLabel}</label>
        <input
          type="text"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 w-full rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-3 py-2 text-xs text-[var(--admin-text-main)] focus:outline-none focus:border-[var(--admin-accent)]"
          placeholder={PROMO_LINK_TEXTS.namePlaceholder}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { label: PROMO_LINK_TEXTS.channelLabel, val: source, set: setSource, ph: PROMO_LINK_TEXTS.channelPlaceholder },
          { label: PROMO_LINK_TEXTS.typeLabel, val: medium, set: setMedium, ph: PROMO_LINK_TEXTS.typePlaceholder },
          { label: PROMO_LINK_TEXTS.campaignLabel, val: campaign, set: setCampaign, ph: PROMO_LINK_TEXTS.campaignPlaceholder },
        ].map((f, i) => (
          <div key={i}>
            <label className="block text-[11px] font-semibold text-[var(--admin-text-muted)]">{f.label}</label>
            <input
              type="text"
              value={f.val}
              maxLength={40}
              onChange={(e) => f.set(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-3 py-2 text-xs text-[var(--admin-text-main)] focus:outline-none focus:border-[var(--admin-accent)] font-mono"
              placeholder={f.ph}
            />
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-3.5 gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-[11px] text-[var(--admin-text-muted)] mb-1">
            <span>{PROMO_LINK_TEXTS.slugLabel}:</span>
            <strong className="text-[var(--admin-accent-text)] font-mono">/p/{slug}</strong>
            <button
              type="button"
              onClick={() => setSlug(generateLandingSlug())}
              className="inline-flex items-center gap-1 text-[11px] text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
            >
              <RefreshCw className="h-3 w-3" />
              <span>{PROMO_LINK_TEXTS.refreshSlug}</span>
            </button>
          </div>
          <div className="font-mono text-xs text-[var(--admin-text-main)] truncate" title={generatedUrl}>{generatedUrl}</div>
        </div>

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--admin-accent)] px-4 py-2.5 text-xs font-bold text-[var(--admin-on-accent)] hover:opacity-90 transition shadow-sm shrink-0 disabled:opacity-50"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          <span>{createMutation.isPending ? PROMO_LINK_TEXTS.saving : PROMO_LINK_TEXTS.saveAndCopy}</span>
        </button>
      </div>
    </form>
  );
};

export default PromoLinkForm;
