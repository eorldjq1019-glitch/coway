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
    <div className={`rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-xs text-slate-200 backdrop-blur-sm space-y-4 ${className}`}>
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Link2 className="h-5 w-5 text-cyan-400" />
          <div>
            <h4 className="text-sm font-bold text-white">{t("adminPromoLink.title")}</h4>
            <p className="text-[11px] text-slate-400">{t("adminPromoLink.hint")}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleGenerateNew}
          className="flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 transition"
        >
          <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
          <span>{t("adminPromoLink.generate")}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="text-[11px] font-semibold text-slate-400">utm_source</label>
          <input
            type="text"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 font-mono"
            placeholder="meta"
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold text-slate-400">utm_medium</label>
          <input
            type="text"
            value={medium}
            onChange={(e) => setMedium(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 font-mono"
            placeholder="cpc"
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold text-slate-400">utm_campaign</label>
          <input
            type="text"
            value={campaign}
            onChange={(e) => setCampaign(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 font-mono"
            placeholder="summer2026"
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-3.5 gap-3">
        <div className="flex-1 min-w-0">
          <div className="text-[11px] text-slate-500 mb-0.5">
            Slug: <strong className="text-cyan-300 font-mono">/p/{slug}</strong>
          </div>
          <div className="font-mono text-xs text-slate-200 truncate">{generatedUrl}</div>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 rounded-xl bg-cyan-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-cyan-500 transition shadow-sm shrink-0"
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
