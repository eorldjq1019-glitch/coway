import React from "react";
import { useRoute } from "wouter";
import { ArrowRight, BadgeCheck, Sparkles } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";

export default function CampaignLanding() {
  const [, params] = useRoute("/campaign/:slug");
  const campaign = trpc.public.campaign.useQuery({ slug: params?.slug ?? "" }, { enabled: Boolean(params?.slug) });

  if (campaign.isLoading) {
    return (
      <main className="campaign-page py-16 px-4">
        <ExperienceState kind="loading" title="캠페인을 준비하고 있어요." description="추천 링크 정보를 안전하게 확인하는 중입니다." />
      </main>
    );
  }

  if (campaign.isError) {
    return (
      <main className="campaign-page py-16 px-4">
        <ExperienceState kind="error" title="캠페인 정보를 불러오지 못했어요." description="네트워크 연결을 확인한 뒤 다시 시도해 주세요." actionLabel="다시 시도" onAction={() => campaign.refetch()} />
      </main>
    );
  }

  if (!campaign.data) {
    return (
      <main className="campaign-page py-16 px-4">
        <ExperienceState kind="empty" title="캠페인을 찾을 수 없습니다." description="링크를 다시 확인하거나 파트너스 소개 페이지에서 상담을 신청해 주세요." actionLabel="소개 페이지로 이동" actionKind="navigate" onAction={() => { window.location.href = "/"; }} />
      </main>
    );
  }

  const item = campaign.data;
  const query = new URLSearchParams();
  if (item.referralCode) query.set("ref", item.referralCode);
  if (item.utmCampaign) query.set("utm_campaign", item.utmCampaign);

  return (
    <main className="campaign-page py-16 px-4 max-w-[760px] mx-auto">
      <section className="rounded-[24px] bg-white border border-[oklab(0_0_0/0.06)] p-8 sm:p-12 shadow-[var(--shadow-subtle)] text-center">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e8f1ff] text-[#08304c] text-xs font-bold mb-4">
          <Sparkles size={14} /> PARTNER INVITATION
        </span>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-[#08304c] mb-3 leading-snug">
          {item.headline}
        </h1>
        <p className="text-sm sm:text-base text-[#797979] max-w-[480px] mx-auto mb-8 leading-relaxed">
          {item.subheadline || "내 생활에 맞는 시간으로 새로운 활동 기회를 만들어 보세요."}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8 text-left">
          <div className="p-3.5 rounded-[16px] bg-[#f8f9fa] flex items-center gap-2 text-xs font-semibold text-[#08304c]">
            <BadgeCheck size={18} className="text-[#08304c] flex-shrink-0" />
            <span>내 시간에 맞춘 활동</span>
          </div>
          <div className="p-3.5 rounded-[16px] bg-[#f8f9fa] flex items-center gap-2 text-xs font-semibold text-[#08304c]">
            <BadgeCheck size={18} className="text-[#08304c] flex-shrink-0" />
            <span>교육부터 상담까지 안내</span>
          </div>
          <div className="p-3.5 rounded-[16px] bg-[#f8f9fa] flex items-center gap-2 text-xs font-semibold text-[#08304c]">
            <BadgeCheck size={18} className="text-[#08304c] flex-shrink-0" />
            <span>추천 링크로 간편한 시작</span>
          </div>
        </div>

        <a
          href={`/apply?${query.toString()}`}
          className="rainbow-outline inline-flex items-center justify-center gap-2 px-8 py-3.5 text-base font-bold text-[#08304c] no-underline hover:opacity-90 transition-opacity"
        >
          상담 신청하고 안내받기 <ArrowRight size={17} />
        </a>
      </section>
    </main>
  );
}
