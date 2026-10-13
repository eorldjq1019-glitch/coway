import React from "react";
import { useLocation, Link } from "wouter";
import { trpc } from "../lib/trpc.js";
import { miniMarkdown } from "../lib/miniMarkdown.js";
import { Printer, ArrowLeft, ShieldCheck, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/useI18n";
import { P3_TEXT } from "@/lib/p3Text";
import { hasLegalDocPlaceholders } from "../../../shared/legalPlaceholders.js";
export { hasLegalDocPlaceholders };

export function LegalPage() {
  const { t } = useI18n();
  const [location] = useLocation();
  const isTerms = location.includes("/terms");
  const docId = isTerms ? "terms_of_service" : "privacy_policy";

  const { data: doc, isLoading, error } = trpc.legal.get.useQuery(
    { docId },
    { staleTime: 60000 }
  );

  const [showUpcoming, setShowUpcoming] = React.useState(false);
  const isPendingDoc = Boolean(doc && hasLegalDocPlaceholders(doc.contentMd));

  React.useEffect(() => {
    if (isPendingDoc) {
      let meta = document.querySelector('meta[name="robots"]');
      let created = false;
      if (!meta) {
        meta = document.createElement("meta");
        meta.setAttribute("name", "robots");
        document.head.appendChild(meta);
        created = true;
      }
      meta.setAttribute("content", "noindex");
      return () => {
        if (created) meta?.remove();
        else meta?.removeAttribute("content");
      };
    }
  }, [isPendingDoc]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      {isPendingDoc && <meta name="robots" content="noindex" />}
      {/* 상단 네비게이션 헤더 */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            <span>{t("legal.goHome")}</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="border-border bg-card hover:bg-muted text-xs text-foreground"
            >
              <Printer className="w-3.5 h-3.5 mr-1.5" />
              인쇄 / PDF 저장
            </Button>
          </div>
        </div>
      </header>

      {/* 메인 약관 컨테이너 */}
      <main className="max-w-4xl mx-auto px-4 py-8 md:py-12">
        <div className="rounded-2xl border border-border bg-card/60 p-6 md:p-10 shadow-2xl backdrop-blur-sm">
          {isLoading ? (
            <div className="py-20 text-center text-muted-foreground">약관 문서를 불러오는 중입니다...</div>
          ) : error ? (
            <div className="py-20 text-center text-destructive">약관 문서를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</div>
          ) : isPendingDoc && doc ? (
            <div className="py-20 text-center space-y-3">
              <ShieldCheck className="w-10 h-10 text-amber-500 mx-auto" />
              <h2 className="text-xl font-bold text-foreground">{doc.title}</h2>
              <p className="text-sm text-muted-foreground">{t("legal.preparing")}</p>
              <Link href="/" className="inline-block mt-3 text-xs text-primary hover:underline">{t("legal.goHome")}</Link>
            </div>
          ) : doc ? (
            <>
              {/* 문서 헤더 */}
              <div className="border-b border-border pb-6 mb-8">
                <div className="flex items-center gap-2 mb-2 text-primary text-sm font-semibold">
                  {isTerms ? <FileText className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                  <span>공식 고지 문서</span>
                </div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mb-3">
                  {doc.title}
                </h1>
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span className="rounded bg-muted px-2 py-0.5 font-mono text-foreground">
                    v{doc.version}.0
                  </span>
                  <span>시행일자: {doc.effectiveDate}</span>
                </div>
                {doc.upcoming && (
                  <div className="mt-3 text-sm text-muted-foreground">
                    <p>{P3_TEXT.upcomingNotice(doc.upcoming.effectiveDate)}</p>
                    <button type="button" className="underline text-primary" onClick={() => setShowUpcoming((v) => !v)}>{P3_TEXT.upcomingToggle}</button>
                    {showUpcoming && <div className="mt-2" dangerouslySetInnerHTML={{ __html: miniMarkdown(doc.upcoming.contentMd) }} />}
                  </div>
                )}
              </div>

              {/* 본문 렌더링 (안전한 miniMarkdown 사용) */}
              <div
                className="prose prose-invert max-w-none text-muted-foreground leading-relaxed text-sm md:text-base space-y-4 [&>h1]:text-xl [&>h1]:font-bold [&>h1]:text-foreground [&>h2]:text-lg [&>h2]:font-bold [&>h2]:text-foreground [&>h2]:border-b [&>h2]:border-border [&>h2]:pb-2 [&>h3]:text-base [&>h3]:font-semibold [&>h3]:text-foreground [&>p]:text-muted-foreground [&>ul]:list-disc [&>ul]:pl-5 [&>ul>li]:text-muted-foreground"
                dangerouslySetInnerHTML={{ __html: miniMarkdown(doc.contentMd) }}
              />

              {/* 하단 개정/열람 안내 */}
              <div className="mt-12 pt-6 border-t border-border text-xs text-muted-foreground flex flex-wrap justify-between gap-2">
                <span>코웨이 공식대리점 법무팀 관리</span>
                <span>최종 수정: {new Date(doc.updatedAt).toLocaleDateString()}</span>
              </div>
            </>
          ) : null}
        </div>
      </main>
    </div>
  );
}

export default LegalPage;
