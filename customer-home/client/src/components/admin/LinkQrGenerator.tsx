import React, { useState, useMemo } from "react";
import { QrCode, Copy, Check, ExternalLink, Link2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/useI18n";

export interface LinkQrGeneratorProps {
  partnerCode?: string;
  defaultCampaign?: string;
  className?: string;
}

export const LinkQrGenerator: React.FC<LinkQrGeneratorProps> = ({
  partnerCode = "CW_MAIN_01",
  defaultCampaign = "spring-2026",
  className = "",
}) => {
  const { t } = useI18n();
  const [source, setSource] = useState("instagram");
  const [medium, setMedium] = useState("cpc");
  const [campaign, setCampaign] = useState(defaultCampaign);
  const [copied, setCopied] = useState(false);

  // UTM 자동 부여 URL 생성
  const generatedUrl = useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://coway.live";
    const params = new URLSearchParams({
      rc: partnerCode,
      utm_source: source,
      utm_medium: medium,
      utm_campaign: campaign,
    });
    return `${origin}/?${params.toString()}`;
  }, [partnerCode, source, medium, campaign]);

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedUrl);
    setCopied(true);
    toast.success(t("partnerCampaign.linkCopied"));
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-xs text-slate-200 backdrop-blur-sm space-y-4 ${className}`}>
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Link2 className="h-5 w-5 text-cyan-400" />
          <div>
            <h4 className="text-sm font-bold text-white">{t("partnerCampaign.generatorTitle")}</h4>
            <p className="text-[11px] text-slate-400">{t("partnerCampaign.generatorSubtitle")}</p>
          </div>
        </div>
        <span className="rounded-full bg-cyan-500/20 px-2.5 py-0.5 text-[11px] font-bold text-cyan-300 ring-1 ring-cyan-500/30">
          UTM Tracking
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="text-[11px] font-semibold text-slate-400">채널 (utm_source)</label>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="instagram">인스타그램 (instagram)</option>
            <option value="youtube">유튜브 (youtube)</option>
            <option value="blog">네이버 블로그 (blog)</option>
            <option value="kakaotalk">카카오톡 (kakaotalk)</option>
            <option value="offline">오프라인 QR (offline)</option>
          </select>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-slate-400">유형 (utm_medium)</label>
          <select
            value={medium}
            onChange={(e) => setMedium(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="cpc">광고 피드 (cpc)</option>
            <option value="organic">프로필 링크 (organic)</option>
            <option value="story">스토리 숏폼 (story)</option>
            <option value="dm">1:1 DM 상담 (dm)</option>
            <option value="print">전단지/배너 (print)</option>
          </select>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-slate-400">캠페인 (utm_campaign)</label>
          <input
            type="text"
            value={campaign}
            onChange={(e) => setCampaign(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 font-mono"
            placeholder="예: spring-2026"
          />
        </div>
      </div>

      {/* 생성된 링크 및 QR 코드 SVG */}
      <div className="flex flex-col sm:flex-row items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-3.5 gap-3">
        <div className="flex-1 min-w-0">
          <div className="text-[11px] text-slate-500 mb-0.5">추천인 코드: <strong className="text-cyan-300 font-mono">{partnerCode}</strong></div>
          <div className="font-mono text-xs text-slate-200 truncate">{generatedUrl}</div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* 간이 QR SVG 시각화 */}
          <div className="h-9 w-9 rounded-lg bg-white p-1 flex items-center justify-center shadow-sm">
            <QrCode className="h-7 w-7 text-slate-950" />
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 rounded-xl bg-cyan-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-cyan-500 transition shadow-sm"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? "복사됨" : "링크 복사"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
export default LinkQrGenerator;
