import { BarChart3 } from "lucide-react";
import { ExperienceState } from "@/components/ExperienceState";

type FunnelItem = {
  key: string;
  visits: number;
  ctaClicks: number;
  formStarts: number;
  submitted: number;
};

export function CampaignFunnelSection({
  funnels,
}: {
  funnels: FunnelItem[];
}) {
  return (
    <section className="admin-section funnel-section">
      <div className="ops-section-heading">
        <BarChart3 size={17} />
        <div>
          <h2>추천·채널 전환 퍼널</h2>
          <p>방문 → CTA → 신청 시작 → 접수 흐름을 비교합니다.</p>
        </div>
      </div>
      <div className="funnel-grid">
        {funnels.length > 0 ? (
          funnels.map((row) => (
            <article key={row.key}>
              <strong>{row.key}</strong>
              <div>
                <span>방문 <b>{row.visits}</b></span>
                <span>CTA <b>{row.ctaClicks}</b></span>
                <span>시작 <b>{row.formStarts}</b></span>
                <span>접수 <b>{row.submitted}</b></span>
              </div>
            </article>
          ))
        ) : (
          <ExperienceState
            kind="empty"
            title="전환 데이터가 아직 없습니다."
            description="추천 링크 유입과 상담 신청이 누적되면 퍼널을 확인할 수 있습니다."
            className="admin-state-inline"
          />
        )}
      </div>
    </section>
  );
}
