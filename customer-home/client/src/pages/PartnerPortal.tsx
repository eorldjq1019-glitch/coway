import { useRoute } from "wouter";
import { trpc } from "@/lib/trpc";
import { PartnerBankAccountCard } from "@/components/partner/PartnerBankAccountCard";
import { PartnerShareLinkCard } from "@/components/partner/PartnerShareLinkCard";
import { PartnerMonthlySettlements } from "@/components/partner/PartnerMonthlySettlements";
import { PartnerReviewStatusCard } from "@/components/partner/PartnerReviewStatusCard";
import { PartnerContractCard } from "@/components/partner/PartnerContractCard";
import { PartnerDocUploadCard } from "@/components/partner/PartnerDocUploadCard";
import { PartnerPortalReissueForm } from "@/components/partner/PartnerPortalReissueForm";
import { PARTNER_PORTAL_TEXTS } from "@/components/partner/partnerPortalTexts";
import { Users, TrendingUp, Award, ShieldCheck, Clock } from "lucide-react";
import type { PartnerPortalInboxItem } from "@shared/partnerPortalTypes";
import { useI18n } from "@/lib/i18n/useI18n";

export default function PartnerPortal() {
  const { t } = useI18n();
  const [match1, params1] = useRoute("/partner/p/:token");
  const [match2, params2] = useRoute("/:lang/partner/p/:token");
  const token = (match1 ? params1?.token : match2 ? params2?.token : "") ?? "";

  const summaryQuery = trpc.partnerPortal.summary.useQuery({ token }, { enabled: Boolean(token), retry: false });
  const inboxQuery = trpc.partnerPortal.inbox.useQuery({ token }, { enabled: Boolean(token), retry: false });
  const reviewStatusQuery = trpc.partnerPortal.reviewStatus.useQuery({ token }, { enabled: Boolean(token), retry: false });

  const summary = summaryQuery.data;
  const inbox = (inboxQuery.data as PartnerPortalInboxItem[]) ?? [];
  const review = reviewStatusQuery.data;

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <meta name="robots" content="noindex" />
        <div className="bg-white p-6 rounded-xl border border-slate-200 text-center max-w-md">
          <h2 className="text-lg font-bold text-slate-800">{t("partnerPortal.invalidAccess")}</h2>
          <p className="text-sm text-slate-500 mt-2">{t("partnerPortal.invalidAccessDesc")}</p>
        </div>
      </div>
    );
  }

  if (summaryQuery.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <meta name="robots" content="noindex" />
        <div className="bg-white p-6 rounded-xl border border-slate-200 text-center max-w-md">
          <p className="text-sm text-slate-500 font-medium">파트너 정보를 불러오는 중입니다...</p>
        </div>
      </div>
    );
  }

  if (summaryQuery.isError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <meta name="robots" content="noindex" />
        <div className="bg-white p-6 rounded-xl border border-slate-200 text-center max-w-md">
          <h2 className="text-lg font-bold text-rose-700">{t("partnerPortal.expiredTitle")}</h2>
          <p className="text-sm text-slate-500 mt-2">{t("partnerPortal.expiredDesc")}</p>
          <PartnerPortalReissueForm />
        </div>
      </div>
    );
  }

  const pendingComm = summary?.stats?.pendingCommission ?? 0;

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6">
      <meta name="robots" content="noindex" />
      <div className="max-w-3xl mx-auto space-y-6">
        {/* 1. Header */}
        <header className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-emerald-800 tracking-wider">COWAY PARTNERS</span>
            <h1 className="text-2xl font-black text-slate-900 mt-0.5">
              {summary?.code ? `${summary.code} ${t("partnerPortal.portalTitle")}` : t("partnerPortal.portalTitle")}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {t("partnerPortal.referralCode")} <span className="font-mono font-bold text-emerald-700">{summary?.code}</span>
            </p>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-100/60 border border-emerald-300 rounded-full text-xs font-semibold text-emerald-900">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <span>{t("partnerPortal.secureSession")}</span>
          </div>
        </header>

        {/* 2. Stats Grid (+ Pending Commission) */}
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-slate-400" /> {t("partnerPortal.leadsCount")}
              </span>
              <div className="text-2xl font-bold text-slate-900 mt-1">
                {t("partnerPortal.countUnit", { count: summary?.stats?.leads ?? 0 })}
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600" /> {t("partnerPortal.contractsCount")}
              </span>
              <div className="text-2xl font-bold text-emerald-700 mt-1">
                {t("partnerPortal.countUnit", { count: summary?.stats?.contracts ?? 0 })}
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-amber-500" /> {t("partnerPortal.commission")}
              </span>
              <div className="text-2xl font-bold text-amber-600 mt-1">
                {t("partnerPortal.wonUnit", { amount: (summary?.stats?.commissionTotal ?? 0).toLocaleString() })}
              </div>
              {summary?.stats?.commissionIsEstimate !== false && (
                <span className="inline-block mt-1 text-[11px] font-semibold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                  {t("partnerPortal.estimatedSettlement")}
                </span>
              )}
            </div>
          </div>
          {pendingComm > 0 && (
            <div className="flex items-center justify-between px-4 py-2.5 bg-amber-50/70 border border-amber-200 rounded-lg text-xs text-amber-900">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                {PARTNER_PORTAL_TEXTS.pendingCommissionNotice}
                <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                  {PARTNER_PORTAL_TEXTS.estimateBadge}
                </span>
              </span>
              <span className="font-bold text-amber-800 text-sm">
                {pendingComm.toLocaleString()}원
              </span>
            </div>
          )}
        </div>

        {/* 3. Review Status */}
        <PartnerReviewStatusCard
          reviewStatus={review?.reviewStatus}
          idVerified={review?.idVerified}
          bankAccountVerified={review?.bankAccountVerified}
          trainingCompleted={review?.trainingCompleted}
          isLoading={reviewStatusQuery.isLoading}
        />

        {/* 3-1. Contract Card (PL-EC1) */}
        <PartnerContractCard contract={summary?.contract} />

        {/* 4. Referral Share Link */}
        {summary?.code && (
          summary?.linkLockedByContract ? (
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm text-center">
              <p className="text-sm font-medium text-slate-700">{t("partnerPortal.linkLocked")}</p>
            </div>
          ) : (
            <PartnerShareLinkCard code={summary.code} />
          )
        )}

        {/* 5. Monthly Settlements */}
        <PartnerMonthlySettlements settlements={summary?.monthlySettlements ?? []} />

        {/* 6. Bank Account & Documents Registration Cards */}
        <PartnerBankAccountCard token={token} />
        <PartnerDocUploadCard token={token} />

        {/* 7. Inbox / Referred Leads */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <h3 className="font-semibold text-slate-800 text-base mb-3 flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-600" /> {t("partnerPortal.referredLeadsTitle")}
          </h3>
          {inbox.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">{t("partnerPortal.noLeads")}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {inbox.map((lead: PartnerPortalInboxItem) => {
                const dateStr = typeof lead.createdAt === "string"
                  ? lead.createdAt.slice(0, 10)
                  : lead.createdAt instanceof Date
                  ? lead.createdAt.toISOString().slice(0, 10)
                  : t("partnerPortal.recent");
                return (
                  <div key={lead.id || lead.maskedName} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-slate-800">{lead.maskedName}</span>
                      <span className="text-slate-400 ml-2">{dateStr}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                      {lead.status || t("partnerPortal.statusReceived")}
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
