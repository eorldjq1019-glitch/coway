import React from "react";
import { Link } from "wouter";
import { useI18n } from "@/lib/i18n/useI18n";
import { trpc } from "../../lib/trpc";
import { ShieldCheck, PhoneCall, Building2 } from "lucide-react";

export function SiteFooter({ configs: propConfigs }: { configs?: any[] } = {}) {
  const { t } = useI18n();
  const configQuery = trpc.systemConfigs.public.useQuery(undefined, {
    staleTime: 300000,
    enabled: !propConfigs,
  });

  const configs = propConfigs || configQuery.data || [];
  const businessInfo = (configs.find((c: any) => c.key === "business_info")?.valueJson || {}) as any;
  const companyName = businessInfo?.companyName || "코웨이 공식 판매 파트너";
  const ceoName = businessInfo?.ceoName;
  const bizNumber = businessInfo?.bizNumber;
  const mailOrderNumber = businessInfo?.mailOrderNumber;
  const address = businessInfo?.address;
  const csPhone = businessInfo?.csPhone;

  return (
    <footer className="w-full border-t border-slate-800/80 bg-slate-950 text-slate-400 font-sans mt-auto">
      <div className="max-w-6xl mx-auto px-4 py-8 md:py-12">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-8">
          {/* 좌측: 상호 및 사업자 정보 */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-primary shrink-0" />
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
            </div>
          </div>

          {/* 우측: 약관 링크 및 안전 고지 */}
          <div className="flex flex-col sm:flex-row md:flex-col items-start md:items-end justify-between gap-4 border-t border-slate-900 md:border-t-0 pt-4 md:pt-0">
            <div className="flex flex-wrap gap-4 text-xs">
              <Link href="/privacy" className="font-semibold text-slate-300 hover:text-primary transition-colors">
                개인정보처리방침
              </Link>
              <span className="text-slate-700">|</span>
              <Link href="/terms" className="text-slate-400 hover:text-primary transition-colors">
                서비스이용약관
              </Link>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>개인정보보호법 및 5년 법정보관 규격 준수</span>
            </div>
          </div>
        </div>

        {/* 최하단 면책 및 카피라이트 */}
        <div className="mt-8 pt-6 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 gap-2">
          <p>© {new Date().getFullYear()} Coway Official Partner. All rights reserved.</p>
          <p className="text-center sm:text-right">
            본 사이트는 코웨이 공식 파트너의 상담 및 렌탈 신청 안내를 지원하는 서비스입니다.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default SiteFooter;
