import React from "react";
import { useRoute } from "wouter";
import { BadgeCheck } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import { HeroCollage } from "@/components/HeroCollage";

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
        <ExperienceState kind="empty" title="캠페인을 찾을 수 없습니다." description="링크를 다시 확인하거나 공식대리점 소개 페이지에서 상담을 신청해 주세요." actionLabel="소개 페이지로 이동" actionKind="navigate" onAction={() => { window.location.href = "/"; }} />
      </main>
    );
  }

  const item = campaign.data;
  const query = new URLSearchParams();
  if (item.referralCode) query.set("ref", item.referralCode);
  if (item.utmCampaign) query.set("utm_campaign", item.utmCampaign);

  return (
    <main className="campaign-page py-8 px-4 max-w-[1200px] mx-auto">
      <HeroCollage
        eyebrow="SECOND JOB INVITATION"
        headline={item.headline}
        statLine={item.subheadline || "내 생활에 맞는 시간으로 새로운 활동 기회를 만들어 보세요."}
        ctaHref={`/apply?${query.toString()}`}
        ctaText="상담 신청하고 안내받기"
      />

      <section className="mt-8 rounded-[24px] bg-white border border-[oklab(0_0_0/0.06)] p-8 sm:p-12 shadow-[var(--shadow-subtle)] text-center max-w-[800px] mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
          <div className="p-3.5 rounded-[16px] bg-[#e8f1ff] flex items-center gap-2 text-xs font-semibold text-foreground">
            <BadgeCheck size={18} className="text-foreground flex-shrink-0" />
            <span>내 시간에 맞춘 활동</span>
          </div>
          <div className="p-3.5 rounded-[16px] bg-[#e8f1ff] flex items-center gap-2 text-xs font-semibold text-foreground">
            <BadgeCheck size={18} className="text-foreground flex-shrink-0" />
            <span>상담부터 활동 시작까지 안내</span>
          </div>
          <div className="p-3.5 rounded-[16px] bg-[#e8f1ff] flex items-center gap-2 text-xs font-semibold text-foreground">
            <BadgeCheck size={18} className="text-foreground flex-shrink-0" />
            <span>추천 링크로 간편한 시작</span>
          </div>
        </div>
      </section>
    </main>
  );
}
