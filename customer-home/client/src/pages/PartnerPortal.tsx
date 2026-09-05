import { useMemo } from "react";
import { useRoute } from "wouter";
import { trpc } from "@/lib/trpc";
import { PartnerBankAccountCard } from "@/components/partner/PartnerBankAccountCard";
import { Users, TrendingUp, Award, ExternalLink, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PartnerPortalInboxItem } from "@shared/partnerPortalTypes";

export default function PartnerPortal() {
  const [match1, params1] = useRoute("/partner/p/:token");
  const [match2, params2] = useRoute("/:lang/partner/p/:token");
  const token = (match1 ? params1?.token : match2 ? params2?.token : "") ?? "";

  const summaryQuery = trpc.partnerPortal.summary.useQuery(
    { token },
    { enabled: Boolean(token), retry: false }
  );

  const inboxQuery = trpc.partnerPortal.inbox.useQuery(
    { token },
    { enabled: Boolean(token), retry: false }
  );

  const summary = summaryQuery.data;
  const inbox = (inboxQuery.data as PartnerPortalInboxItem[]) ?? [];

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white p-6 rounded-xl border border-slate-200 text-center max-w-md">
          <h2 className="text-lg font-bold text-slate-800">유효하지 않은 접근</h2>
          <p className="text-sm text-slate-500 mt-2">파트너 전용 링크를 통해 접속해주세요.</p>
        </div>
      </div>
    );
  }

  if (summaryQuery.isError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white p-6 rounded-xl border border-slate-200 text-center max-w-md">
          <h2 className="text-lg font-bold text-rose-700">링크가 만료되었습니다</h2>
          <p className="text-sm text-slate-500 mt-2">
            파트너스 링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-emerald-800 tracking-wider">COWAY PARTNERS</span>
            <h1 className="text-2xl font-black text-slate-900 mt-0.5">
              {summary?.code ? `${summary.code} 파트너` : "파트너"} 전용 포털
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              추천인 코드: <span className="font-mono font-bold text-emerald-700">{summary?.code}</span>
            </p>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-100/60 border border-emerald-300 rounded-full text-xs font-semibold text-emerald-900">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <span>보안 세션 (30일)</span>
          </div>
        </header>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-slate-400" /> 유입 상담 건수
            </span>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {summary?.stats?.leads ?? 0}건
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" /> 계약 완료 건수
            </span>
            <div className="text-2xl font-bold text-emerald-700 mt-1">
              {summary?.stats?.contracts ?? 0}건
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-amber-500" /> 수수료
            </span>
            <div className="text-2xl font-bold text-amber-600 mt-1">
              {(summary?.stats?.commissionTotal ?? 0).toLocaleString()}원
            </div>
            {!(summary?.stats as any)?.confirmedAt && (
              <span className="inline-block mt-1 text-[11px] font-semibold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                정산 확정 전(추정치)
              </span>
            )}
          </div>
        </div>

        {/* Bank Account Registration Card */}
        <PartnerBankAccountCard token={token} />

        {/* Inbox / Referred Leads */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <h3 className="font-semibold text-slate-800 text-base mb-3 flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-600" /> 유입 고객 상담 현황
          </h3>
          {inbox.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">아직 유입된 상담 내역이 없습니다.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {inbox.map((lead: PartnerPortalInboxItem) => {
                const dateStr = typeof lead.createdAt === "string"
                  ? lead.createdAt.slice(0, 10)
                  : lead.createdAt instanceof Date
                  ? lead.createdAt.toISOString().slice(0, 10)
                  : "최근";
                return (
                  <div key={lead.id || lead.maskedName} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-slate-800">{lead.maskedName}</span>
                      <span className="text-slate-400 ml-2">{dateStr}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                      {lead.status || "접수"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
