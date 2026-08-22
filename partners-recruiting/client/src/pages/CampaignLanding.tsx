import { useRoute } from "wouter";
import { ArrowRight, BadgeCheck, Sparkles } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";

export default function CampaignLanding() {
  const [, params] = useRoute("/campaign/:slug");
  const campaign = trpc.public.campaign.useQuery({ slug: params?.slug ?? "" }, { enabled: Boolean(params?.slug) });
  if (campaign.isLoading) return <main className="campaign-page"><ExperienceState kind="loading" title="캠페인을 준비하고 있어요." description="추천 링크 정보를 안전하게 확인하는 중입니다." /></main>;
  if (campaign.isError) return <main className="campaign-page"><ExperienceState kind="error" title="캠페인 정보를 불러오지 못했어요." description="네트워크 연결을 확인한 뒤 다시 시도해 주세요." actionLabel="다시 시도" onAction={() => campaign.refetch()} /></main>;
  if (!campaign.data) return <main className="campaign-page"><ExperienceState kind="empty" title="캠페인을 찾을 수 없습니다." description="링크를 다시 확인하거나 파트너스 소개 페이지에서 상담을 신청해 주세요." actionLabel="소개 페이지로 이동" actionKind="navigate" onAction={() => { window.location.href = "/"; }} /></main>;
  const item = campaign.data;
  const query = new URLSearchParams();
  if (item.referralCode) query.set("ref", item.referralCode);
  if (item.utmCampaign) query.set("utm_campaign", item.utmCampaign);
  return <main className="campaign-page"><section><p><Sparkles size={15} /> PARTNER INVITATION</p><h1>{item.headline}</h1><h2>{item.subheadline || "내 생활에 맞는 시간으로 새로운 활동 기회를 만들어 보세요."}</h2><div className="campaign-points"><span><BadgeCheck /> 내 시간에 맞춘 활동</span><span><BadgeCheck /> 교육부터 상담까지 안내</span><span><BadgeCheck /> 추천 링크로 간편한 시작</span></div><a href={`/apply?${query.toString()}`}>상담 신청하고 안내받기 <ArrowRight size={17} /></a></section></main>;
}
