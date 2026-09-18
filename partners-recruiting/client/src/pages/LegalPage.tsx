import React from "react";
import { useLocation } from "wouter";
import { ArrowLeft, ExternalLink, FileText, ShieldCheck } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { SiteFooter } from "@/components/SiteFooter";
import { privacyConsentSections } from "@/lib/privacyConsent";

export default function LegalPage() {
  const [location] = useLocation();
  const isTerms = location.includes("/terms");
  const { data: config } = trpc.public.config.useQuery();
  const CUSTOMER_SITE_FALLBACK = "https://coway.cowaygoodlife.kr";
  const customerSiteUrl = ((config as any)?.customerSiteUrl || import.meta.env.VITE_CUSTOMER_SITE_URL || "").replace(/\/$/, "");
  const base = customerSiteUrl || CUSTOMER_SITE_FALLBACK;

  const title = isTerms ? "이용약관" : "개인정보처리방침";
  const externalDocUrl = `${base}${isTerms ? "/terms" : "/privacy"}`;

  return (
    <main className="legal-page min-h-screen bg-background text-foreground py-8 px-4">
      <div className="max-w-[680px] mx-auto">
        <div className="mb-6">
          <a href="/" className="apply-home inline-flex items-center gap-1.5 text-xs font-semibold text-foreground hover:opacity-75 transition-opacity no-underline">
            <ArrowLeft size={15} /> 공식대리점 홈으로 돌아가기
          </a>
        </div>

        <section className="rounded-[24px] border border-border bg-card p-6 sm:p-10 shadow-[var(--shadow-subtle)]">
          <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground mb-2">
            {isTerms ? <FileText size={16} /> : <ShieldCheck size={16} />}
            <span>COWAY SECOND JOB 공식 고지 문서</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground mb-3">
            {title}
          </h1>

          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed mb-6">
            {isTerms
              ? "코웨이 더좋은 공식대리점 및 고객 서비스 이용약관 전문은 코웨이 본사 공식 시스템을 통해 투명하게 공개 및 관리됩니다."
              : "코웨이 더좋은 공식대리점은 개인정보보호법 및 관계 법령을 준수하며, 상담 및 활동 접수 시 수집된 정보는 안전하게 보관·관리됩니다."}
          </p>

          {!isTerms && (
            <div className="flex flex-col gap-4 border-t border-border pt-6 mb-6 text-left">
              <h2 className="text-sm font-bold text-foreground mb-1">공식대리점 상담 신청 개인정보 처리 기준</h2>
              {privacyConsentSections.map((sec) => (
                <div key={sec.title} className="p-3.5 rounded-[16px] bg-muted border border-border">
                  <strong className="block text-xs font-bold text-foreground mb-1">{sec.title}</strong>
                  <p className="text-xs text-muted-foreground leading-relaxed m-0">{sec.content}</p>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-[oklab(0_0_0/0.06)] pt-6 text-center">
            <a
              href={externalDocUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rainbow-outline inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-xs sm:text-sm font-bold text-foreground no-underline hover:opacity-90 shadow-[var(--shadow-subtle)]"
            >
              공식 {title} 전문 확인하기 <ExternalLink size={15} />
            </a>
          </div>
        </section>
      </div>

      <SiteFooter className="mt-16" />
    </main>
  );
}
