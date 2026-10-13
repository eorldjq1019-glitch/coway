import { useMemo, useState } from "react";
import { BarChart3, Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import AdminShell from "./AdminShell";
import { CampaignCreateSection } from "./adminPartner/CampaignCreateSection";
import { CampaignFunnelSection } from "./adminPartner/CampaignFunnelSection";
import { LinkQrGenerator } from "@/components/admin/LinkQrGenerator";
import { PromoLinkGenerator } from "@/components/admin/PromoLinkGenerator";
import { downloadCsv } from "./adminPartner/campaignUtils";
import { fmtKst } from "@/lib/adminDate";
import { ConfirmActionDialog } from "@/components/admin/ConfirmActionDialog";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";
import { PARTNERS_SITE_ORIGIN } from "@/lib/campaignText"; import { CampaignToggle } from "./adminPartner/CampaignToggle";
import "./AdminPartnerCampaigns.css";

function CampaignsScreen() {
  const [showConfirm, setShowConfirm] = useState(false);
  const campaigns = trpc.partnerAdmin.campaigns.useQuery();
  const analytics = trpc.partnerAdmin.advancedAnalytics.useQuery();
  const leads = trpc.partnerAdmin.leads.useQuery();

  const campaignStats = [...(analytics.data?.campaigns ?? [])].sort((a, b) => b.leads - a.leads);
  const total = useMemo(() => campaignStats.reduce((sum, item) => sum + item.leads, 0), [campaignStats]);
  const totalCompleted = useMemo(() => campaignStats.reduce((sum, item) => sum + item.completed, 0), [campaignStats]);
  const totalSpend = useMemo(() => campaignStats.reduce((sum, item) => sum + Number(item.spendKrw), 0), [campaignStats]);
  const cpl = total > 0 ? Math.round(totalSpend / total) : null;
  const costPerCompletion = totalCompleted > 0 ? Math.round(totalSpend / totalCompleted) : null;

  const retryAll = () => {
    campaigns.refetch();
    analytics.refetch();
    leads.refetch();
  };

  const handleExportCsv = () => {
    if (!leads.data || leads.data.length === 0) return;
    downloadCsv(
      leads.data.map((lead) => ({
        신청자: lead.name,
        연락처: lead.phone,
        상태: lead.status,
        우선순위: lead.priority,
        상담원: lead.assigneeName ?? "미지정",
        희망시간: lead.preferredTimeSlot || lead.preferredTime,
        연락방법: lead.preferredContactMethod,
        추천코드: lead.referralCode ?? "없음",
        접수일: fmtKst(lead.createdAt),
      }))
    );
  };

  const funnels = [
    ...(analytics.data?.funnels ?? []),
    ...(analytics.data?.channelsBySource ?? []).map((row) => ({ ...row, key: `채널: ${row.key}` })),
  ];

  return (
    <div className="partner-campaigns-page">
      <div className="campaign-top-actions">
        <button
          className="admin-outline"
          type="button"
          disabled={!leads.data || leads.data.length === 0}
          onClick={() => setShowConfirm(true)}
        >
          <Download size={15} /> {CONFIRM_TEXT.campaignCsvButton}
        </button>
      </div>

      <ConfirmActionDialog
        open={showConfirm}
        onOpenChange={setShowConfirm}
        title={CONFIRM_TEXT.campaignCsv.title}
        description={CONFIRM_TEXT.campaignCsv.description}
        confirmLabel={CONFIRM_TEXT.campaignCsv.confirmLabel}
        cancelLabel={CONFIRM_TEXT.cancel}
        onConfirm={() => {
          setShowConfirm(false);
          handleExportCsv();
        }}
      />

      {analytics.isLoading || campaigns.isLoading ? (
        <ExperienceState
          kind="loading"
          title="캠페인 성과를 집계하고 있어요."
          description="리드·완료 전환·광고비 데이터를 확인하는 중입니다."
          className="admin-state-card"
        />
      ) : analytics.isError || campaigns.isError ? (
        <ExperienceState
          kind="error"
          title="캠페인 성과를 불러오지 못했어요."
          description="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
          actionLabel={ADMIN_STATE_TEXT.retry}
          onAction={retryAll}
          className="admin-state-card"
        />
      ) : (
        <>
          <div className="metric-strip">
            <article>
              <small>캠페인 리드</small>
              <strong>{total}건</strong>
            </article>
            <article>
              <small>완료 전환</small>
              <strong>{totalCompleted}건</strong>
            </article>
            <article>
              <small>리드당 광고비</small>
              <strong>{cpl === null ? "—" : `${cpl.toLocaleString()}원`}</strong>
            </article>
            <article>
              <small>완료 전환당 광고비</small>
              <strong>{costPerCompletion === null ? "—" : `${costPerCompletion.toLocaleString()}원`}</strong>
            </article>
          </div>

          <div className="ops-two-columns">
            <CampaignCreateSection />

            <section className="admin-section">
              <div className="ops-section-heading">
                <BarChart3 size={17} />
                <div>
                  <h2>캠페인별 성과</h2>
                  <p>광고비 대비 리드·완료 전환 효율을 비교합니다.</p>
                </div>
              </div>
              <div className="campaign-list">
                {campaignStats.length > 0 ? (
                  campaignStats.map((item) => {
                    const itemCpl = item.leads > 0 ? Math.round(Number(item.spendKrw) / item.leads) : null;
                    const itemCpc = item.completed > 0 ? Math.round(Number(item.spendKrw) / item.completed) : null;
                    return (
                      <article key={item.id}>
                        <div>
                          <strong>{item.name}</strong>
                          <span>
                            리드 {item.leads}건 · 완료 {item.completed}건 · 리드당 {itemCpl === null ? "—" : `${itemCpl.toLocaleString()}원`} · 완료당 {itemCpc === null ? "—" : `${itemCpc.toLocaleString()}원`}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(`${PARTNERS_SITE_ORIGIN}/campaign/${item.slug}`);
                            toast.success("캠페인 링크를 복사했습니다.");
                          }}
                        >
                          <Copy size={14} /> 링크
                        </button><CampaignToggle id={item.id} enabled={item.enabled !== false} />
                      </article>
                    );
                  })
                ) : (
                  <ExperienceState
                    kind="empty"
                    title="아직 등록된 캠페인이 없습니다."
                    description="왼쪽 폼에서 첫 캠페인을 만들고 추천 링크를 공유해 보세요."
                    className="admin-state-inline"
                  />
                )}
              </div>
            </section>
          </div>

          <div style={{ marginTop: "16px", marginBottom: "16px" }}>
            <LinkQrGenerator />
          </div>

          <div style={{ marginTop: "16px", marginBottom: "16px" }}>
            <PromoLinkGenerator />
          </div>

          <CampaignFunnelSection funnels={funnels} />
        </>
      )}
    </div>
  );
}

export function AdminPartnerCampaignsContent() {
  return <CampaignsScreen />;
}

export function AdminPartnerCampaignsPage() {
  return (
    <AdminShell eyebrow="PARTNERS CAMPAIGNS" title="추천 캠페인·전환 분석">
      <AdminPartnerCampaignsContent />
    </AdminShell>
  );
}

export { AdminPartnerCampaignsContent as AdminPartnerCampaigns };
export default AdminPartnerCampaignsPage;

