import React, { useState, useMemo } from "react";
import { Copy, Check, Link2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/useI18n";
import { generateLandingSlug } from "@/components/promo/landingSlug";

export interface PromoLinkGeneratorProps {
  className?: string;
}

const PromoLinkGeneratorInner: React.FC<PromoLinkGeneratorProps> = ({
  className = "",
}) => {
  const { t } = useI18n();
  const [slug, setSlug] = useState(() => generateLandingSlug());
  const [source, setSource] = useState("");
  const [medium, setMedium] = useState("");
  const [campaign, setCampaign] = useState("");
  const [copied, setCopied] = useState(false);

  const generatedUrl = useMemo(() => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://coway.cowaygoodlife.kr";
    const params = new URLSearchParams();
    if (source.trim()) params.set("utm_source", source.trim());
    if (medium.trim()) params.set("utm_medium", medium.trim());
    if (campaign.trim()) params.set("utm_campaign", campaign.trim());

    const qs = params.toString();
    return `${origin}/p/${slug}${qs ? `?${qs}` : ""}`;
  }, [slug, source, medium, campaign]);

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedUrl);
    setCopied(true);
    toast.success(t("adminPromoLink.copied"));
    setTimeout(() => setCopied(false), 2000);
  };

  const handleGenerateNew = () => {
    setSlug(generateLandingSlug());
  };

  return (
    <div className={`rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 text-xs text-[var(--admin-text-main)] backdrop-blur-sm space-y-4 ${className}`}>
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <Link2 className="h-5 w-5 text-[var(--admin-accent-text)]" />
          <div>
            <h4 className="text-sm font-bold text-[var(--admin-text-main)]">{t("adminPromoLink.title")}</h4>
            <p className="text-[11px] text-[var(--admin-text-muted)]">{t("adminPromoLink.hint")}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleGenerateNew}
          className="flex items-center gap-1.5 rounded-xl bg-[var(--admin-card)] border border-[var(--admin-card-border)] px-3 py-1.5 text-xs font-bold text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)] transition"
        >
          <RefreshCw className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
          <span>{t("adminPromoLink.generate")}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="text-[11px] font-semibold text-[var(--admin-text-muted)]">utm_source</label>
          <input
            type="text"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-3 py-2 text-xs text-[var(--admin-text-main)] focus:outline-none focus:border-[var(--admin-accent)] font-mono"
            placeholder="meta"
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[var(--admin-text-muted)]">utm_medium</label>
          <input
            type="text"
            value={medium}
            onChange={(e) => setMedium(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-3 py-2 text-xs text-[var(--admin-text-main)] focus:outline-none focus:border-[var(--admin-accent)] font-mono"
            placeholder="cpc"
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[var(--admin-text-muted)]">utm_campaign</label>
          <input
            type="text"
            value={campaign}
            onChange={(e) => setCampaign(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-3 py-2 text-xs text-[var(--admin-text-main)] focus:outline-none focus:border-[var(--admin-accent)] font-mono"
            placeholder="summer2026"
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-3.5 gap-3">
        <div className="flex-1 min-w-0">
          <div className="text-[11px] text-[var(--admin-text-muted)] mb-0.5">
            Slug: <strong className="text-[var(--admin-accent-text)] font-mono">/p/{slug}</strong>
          </div>
          <div className="font-mono text-xs text-[var(--admin-text-main)] truncate">{generatedUrl}</div>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 rounded-xl bg-[var(--admin-accent)] px-3.5 py-2 text-xs font-bold text-[var(--admin-on-accent)] hover:opacity-90 transition shadow-sm shrink-0"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          <span>{copied ? t("adminPromoLink.copied") : t("adminPromoLink.copy")}</span>
        </button>
      </div>
    </div>
  );
};

export const PromoLinkGenerator: React.FC<PromoLinkGeneratorProps> = (props) => {
  if (typeof window === "undefined") {
    return <div className={props.className} />;
  }
  return <PromoLinkGeneratorInner {...props} />;
};

export default PromoLinkGenerator;
