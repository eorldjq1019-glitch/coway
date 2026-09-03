import React from "react";
import { useLocation, Link } from "wouter";
import { trpc } from "../lib/trpc.js";
import { miniMarkdown } from "../lib/miniMarkdown.js";
import { Printer, ArrowLeft, ShieldCheck, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

export function LegalPage() {
  const [location] = useLocation();
  const isTerms = location.includes("/terms");
  const docId = isTerms ? "terms_of_service" : "privacy_policy";

  const { data: doc, isLoading, error } = trpc.legal.get.useQuery(
    { docId },
    { staleTime: 60000 }
  );

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      {/* 상단 네비게이션 헤더 */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-900/90 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors">
            <ArrowLeft className="w-4 h-4" />
            <span>홈으로 돌아가기</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-xs text-slate-200"
            >
              <Printer className="w-3.5 h-3.5 mr-1.5" />
              인쇄 / PDF 저장
            </Button>
          </div>
        </div>
      </header>

      {/* 메인 약관 컨테이너 */}
      <main className="max-w-4xl mx-auto px-4 py-8 md:py-12">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 md:p-10 shadow-2xl backdrop-blur-sm">
          {isLoading ? (
            <div className="py-20 text-center text-slate-400">약관 문서를 불러오는 중입니다...</div>
          ) : error ? (
            <div className="py-20 text-center text-rose-400">약관 문서를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</div>
          ) : doc ? (
            <>
              {/* 문서 헤더 */}
              <div className="border-b border-slate-800 pb-6 mb-8">
                <div className="flex items-center gap-2 mb-2 text-cyan-400 text-sm font-semibold">
                  {isTerms ? <FileText className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                  <span>공식 고지 문서</span>
                </div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white mb-3">
                  {doc.title}
                </h1>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                  <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-slate-300">
                    v{doc.version}.0
                  </span>
                  <span>시행일자: {doc.effectiveDate}</span>
                </div>
              </div>

              {/* 본문 렌더링 (안전한 miniMarkdown 사용) */}
              <div
                className="prose prose-invert max-w-none text-slate-300 leading-relaxed text-sm md:text-base space-y-4 [&>h1]:text-xl [&>h1]:font-bold [&>h1]:text-white [&>h2]:text-lg [&>h2]:font-bold [&>h2]:text-slate-100 [&>h2]:border-b [&>h2]:border-slate-800/80 [&>h2]:pb-2 [&>h3]:text-base [&>h3]:font-semibold [&>h3]:text-slate-200 [&>p]:text-slate-300 [&>ul]:list-disc [&>ul]:pl-5 [&>ul>li]:text-slate-300"
                dangerouslySetInnerHTML={{ __html: miniMarkdown(doc.contentMd) }}
              />

              {/* 하단 개정/열람 안내 */}
              <div className="mt-12 pt-6 border-t border-slate-800 text-xs text-slate-500 flex flex-wrap justify-between gap-2">
                <span>코웨이 공식 판매 파트너 법무팀 관리</span>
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
