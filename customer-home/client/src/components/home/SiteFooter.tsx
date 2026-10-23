import React from "react";
import { Link } from "wouter";
import { useI18n } from "@/lib/i18n/useI18n";
import { trpc } from "../../lib/trpc";
import { PhoneCall } from "lucide-react";
import brandAssets from "@shared/brandAssets.json";
import { BUSINESS_INFO_DEFAULTS } from "@shared/businessInfoDefaults";

interface SiteFooterProps {
  configs?: any[];
}

export function SiteFooter({ configs: propConfigs }: SiteFooterProps) {
  const { t } = useI18n();
  const configQuery = trpc.systemConfigs.public.useQuery(undefined, {
    staleTime: 300000,
    enabled: !propConfigs,
  });

  const configs = propConfigs || configQuery.data || [];
  const businessInfo = (configs.find((c: any) => c.key === "business_info")?.valueJson || {}) as any;
  const companyName = businessInfo?.companyName?.trim() || BUSINESS_INFO_DEFAULTS.companyName;
  const ceoName = businessInfo?.ceoName?.trim() || BUSINESS_INFO_DEFAULTS.ceoName;
  const bizNumber = businessInfo?.bizNumber?.trim() || BUSINESS_INFO_DEFAULTS.bizNumber;
  const mailOrderNumber = businessInfo?.mailOrderNumber?.trim() || BUSINESS_INFO_DEFAULTS.mailOrderNumber;
  const address = businessInfo?.address?.trim() || BUSINESS_INFO_DEFAULTS.address;
  const csPhone = businessInfo?.csPhone?.trim() || BUSINESS_INFO_DEFAULTS.csPhone;
  const email = businessInfo?.email?.trim() || BUSINESS_INFO_DEFAULTS.email;

  return (
    <footer className="w-full border-t border-slate-800/80 bg-slate-950 text-slate-400 font-sans mt-auto">
      <div className="max-w-6xl mx-auto px-4 py-8 md:py-12">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-8">
          {/* 좌측: 상호 및 사업자 정보 */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <img
                src={brandAssets.cowayLogoCircle48 || brandAssets.cowayLogoCircle}
                alt="코웨이"
                className="w-6 h-6 object-contain shrink-0"
              />
              <span className="text-base font-bold text-slate-100">{companyName}</span>
            </div>
            <div className="text-xs leading-relaxed text-slate-400 space-y-1">
              {(ceoName || bizNumber) && (
                <p>{[ceoName ? `대표자: ${ceoName}` : null, bizNumber ? `사업자등록번호: ${bizNumber}` : null].filter(Boolean).join(" | ")}</p>
              )}
              {mailOrderNumber && <p>통신판매업신고: {mailOrderNumber}</p>}
              {address && <p>사업장 소재지: {address}</p>}
              {csPhone && (
                <p className="flex items-center gap-1.5 pt-1 text-slate-300">
                  <PhoneCall className="w-3.5 h-3.5 text-primary" />
                  <span>고객 상담 / 접수 안내: {csPhone}</span>
                </p>
              )}
              {email && <p>이메일: {email}</p>}
            </div>

            {/* 결제 안내 상자 & 공식 파트너 배지 */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 pt-2">
              <div className="rounded border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs text-slate-300 leading-relaxed max-w-md">
                {t("footer.noPaymentNotice", { defaultValue: "본 쇼핑몰은 결제 시스템이 없으며, 모든 결제는 후불로 처리됩니다." })}
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900 px-3 py-1 text-xs font-medium text-slate-200 shrink-0">
                <img
                  src={brandAssets.cowayLogoCircle48 || brandAssets.cowayLogoCircle}
                  alt="코웨이"
                  className="w-4 h-4 object-contain shrink-0"
                />
                <span>{t("footer.officialPartnerBadge", { defaultValue: "공식대리점" })}</span>
              </div>
            </div>
          </div>

          {/* 우측: 약관 링크 */}
          <div className="flex flex-col sm:flex-row md:flex-col items-start md:items-end justify-between gap-4 border-t border-slate-900 md:border-t-0 pt-4 md:pt-0">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <Link href="/guide" className="text-slate-400 hover:text-primary transition-colors">
                {t("footer.guide")}
              </Link>
              <span className="text-slate-700">|</span>
              <Link href="/privacy" className="font-semibold text-slate-300 hover:text-primary transition-colors">
                {t("footer.privacy")}
              </Link>
              <span className="text-slate-700">|</span>
              <Link href="/terms" className="text-slate-400 hover:text-primary transition-colors">
                {t("footer.terms")}
              </Link>
            </div>
          </div>
        </div>

        {/* 최하단 면책 및 카피라이트 */}
        <div className="mt-8 pt-6 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 gap-2">
          <p>© {new Date().getFullYear()} {companyName}. {t("footer.rights", { defaultValue: "모든 권리 보유." })}</p>
          <p className="text-center sm:text-right">
            {t("footer.desc", { defaultValue: "본 사이트는 코웨이 공식대리점의 상담 및 렌탈 신청 안내를 지원하는 서비스입니다." })}
          </p>
        </div>
      </div>
    </footer>
  );
}

export default SiteFooter;
