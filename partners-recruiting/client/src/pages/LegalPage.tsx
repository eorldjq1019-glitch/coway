import React from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LegalMarkdown } from "./legalMarkdown";
import "@/styles/landing.css";
import "@/styles/landing-footer.css";

export default function LegalPage() {
  const [location] = useLocation();
  const isTerms = location.includes("/terms");
  const docId = isTerms ? "terms_of_service" : "privacy_policy";
  const defaultTitle = isTerms ? "이용약관" : "개인정보처리방침";

  const { data: doc, isLoading, isError } = trpc.public.legalDoc.useQuery(
    { docId },
    { retry: 1 },
  );

  return (
    <div className="lp lp-legal min-h-screen flex flex-col">
      <header className="lp-header w-full border-b sticky top-0 z-30">
        <div className="max-w-[1080px] mx-auto px-4 h-16 flex items-center justify-between">
          <a href="/" className="inline-flex items-center gap-2 no-underline">
            <img
              src="/landing/logo.png"
              alt="장팀장렌탈"
              className="h-7 w-auto object-contain"
              onError={(e) => {
                (e.currentTarget as HTMLElement).style.display = "none";
              }}
            />
            <span className="font-extrabold text-base tracking-tight">
              장팀장렌탈
            </span>
          </a>
          <a
            href="/apply"
            className="btn btn--primary text-xs sm:text-sm px-4 py-2 rounded-full font-bold no-underline"
          >
            상담 신청
          </a>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[800px] mx-auto px-4 py-8 sm:py-12">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold mb-2">
            {doc?.title || defaultTitle}
          </h1>
          {doc && (
            <p className="text-xs sm:text-sm lp-legal-sub">
              시행일 {doc.effectiveDate || "-"} · 버전 {doc.version || 1}
            </p>
          )}
        </div>

        <section className="lp-legal-card rounded-2xl border p-6 sm:p-10 shadow-[var(--shadow-subtle)] overflow-hidden break-words">
          {isLoading && (
            <div className="py-12 text-center text-sm lp-legal-sub">
              불러오는 중입니다
            </div>
          )}

          {!isLoading && (isError || !doc) && (
            <div className="py-12 text-center text-sm lp-legal-sub">
              문서를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.
            </div>
          )}

          {!isLoading && doc && (
            <LegalMarkdown content={doc.contentMd || ""} />
          )}
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
