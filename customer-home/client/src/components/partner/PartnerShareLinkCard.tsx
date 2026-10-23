import { useState } from "react";
import { Link2, Copy, Check, MessageSquare } from "lucide-react";
import {
  buildReferralLink,
  buildReferralShareText,
} from "@/lib/referralLink";
import { PARTNER_PORTAL_TEXTS } from "./partnerPortalTexts";

interface PartnerShareLinkCardProps {
  code: string;
  origin?: string;
}

export function PartnerShareLinkCard({ code, origin }: PartnerShareLinkCardProps) {
  const [copiedType, setCopiedType] = useState<"link" | "share" | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const link = buildReferralLink(code, origin);
  const shareText = buildReferralShareText(code, origin);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
      setCopiedType(null);
    }, 2000);
  };

  const handleCopyLink = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(link);
      }
      setCopiedType("link");
      showToast(PARTNER_PORTAL_TEXTS.copyLinkSuccess);
    } catch {
      showToast(PARTNER_PORTAL_TEXTS.copyFailed);
    }
  };

  const handleCopyShareText = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
      }
      setCopiedType("share");
      showToast(PARTNER_PORTAL_TEXTS.copyShareSuccess);
    } catch {
      showToast(PARTNER_PORTAL_TEXTS.copyFailed);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-slate-800 text-base flex items-center gap-2">
            <Link2 className="w-4 h-4 text-emerald-700" />
            {PARTNER_PORTAL_TEXTS.shareLinkTitle}
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            {PARTNER_PORTAL_TEXTS.shareLinkDesc}
          </p>
        </div>
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs font-mono text-slate-800 break-all select-all">
        {link}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          onClick={handleCopyLink}
          className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
        >
          {copiedType === "link" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {PARTNER_PORTAL_TEXTS.copyLinkBtn}
        </button>
        <button
          type="button"
          onClick={handleCopyShareText}
          className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition-colors"
        >
          {copiedType === "share" ? <Check className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
          {PARTNER_PORTAL_TEXTS.copyShareTextBtn}
        </button>
      </div>

      {toastMessage && (
        <div className="p-2 rounded bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 text-center font-medium">
          {toastMessage}
        </div>
      )}

      <div className="space-y-1.5 pt-2 border-t border-slate-100 text-[11px] text-slate-500 leading-relaxed">
        <p className="text-slate-600 font-medium">
          {PARTNER_PORTAL_TEXTS.ftcNotice}
        </p>
        <p className="text-slate-400">
          • {PARTNER_PORTAL_TEXTS.thirtyDayNotice}
        </p>
      </div>
    </div>
  );
}
