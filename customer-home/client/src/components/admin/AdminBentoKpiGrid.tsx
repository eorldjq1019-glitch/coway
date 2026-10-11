import { Award, Users, PhoneCall, CheckCircle2, TrendingUp } from "lucide-react";

interface BentoKpiProps {
  totalLeads: number;
  contactingLeads: number;
  closedLeads: number;
  conversionRate?: number;
}

export function AdminBentoKpiGrid({ totalLeads, contactingLeads, closedLeads, conversionRate }: BentoKpiProps) {
  const rate = conversionRate ?? (totalLeads > 0 ? Math.round((closedLeads / totalLeads) * 100) : 0);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "14px", marginBottom: "20px" }}>
      <div style={{ background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)", padding: "18px", borderRadius: "10px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", color: "var(--admin-text-muted)", fontSize: "11px", fontWeight: 700 }}>
          <span>전체 상담 접수</span>
          <Users size={16} color="var(--admin-accent-text)" />
        </div>
        <div style={{ font: "600 28px var(--font-sans, sans-serif)", color: "var(--admin-text-main)", marginTop: "8px" }}>
          {totalLeads.toLocaleString("ko-KR")}건
        </div>
        <div style={{ fontSize: "11px", color: "var(--admin-text-muted)", marginTop: "4px" }}>신규 유입 리드 포함</div>
      </div>

      <div style={{ background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)", padding: "18px", borderRadius: "10px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", color: "var(--admin-text-muted)", fontSize: "11px", fontWeight: 700 }}>
          <span>상담 진행 중</span>
          <PhoneCall size={16} color="var(--admin-accent-text)" />
        </div>
        <div style={{ font: "600 28px var(--font-sans, sans-serif)", color: "var(--admin-accent-text)", marginTop: "8px" }}>
          {contactingLeads.toLocaleString("ko-KR")}건
        </div>
        <div style={{ fontSize: "11px", color: "var(--admin-text-muted)", marginTop: "4px" }}>상담원 배정 및 통화 중</div>
      </div>

      <div style={{ background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)", padding: "18px", borderRadius: "10px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", color: "var(--admin-text-muted)", fontSize: "11px", fontWeight: 700 }}>
          <span>계약 체결 완료</span>
          <CheckCircle2 size={16} color="var(--admin-success-text)" />
        </div>
        <div style={{ font: "600 28px var(--font-sans, sans-serif)", color: "var(--admin-success-text)", marginTop: "8px" }}>
          {closedLeads.toLocaleString("ko-KR")}건
        </div>
        <div style={{ fontSize: "11px", color: "var(--admin-text-muted)", marginTop: "4px" }}>최종 렌탈 계약 성사</div>
      </div>

      <div style={{ background: "var(--admin-warning-soft)", border: "1px solid var(--admin-warning-border)", padding: "18px", borderRadius: "10px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", color: "var(--admin-warning-text)", fontSize: "11px", fontWeight: 700 }}>
          <span>계약 전환율</span>
          <TrendingUp size={16} color="var(--admin-warning-text)" />
        </div>
        <div style={{ font: "600 28px var(--font-sans, sans-serif)", color: "var(--admin-warning-text)", marginTop: "8px" }}>
          {rate}%
        </div>
        <div style={{ fontSize: "11px", color: "var(--admin-text-muted)", marginTop: "4px" }}>접수 대비 전환 효율</div>
      </div>
    </div>
  );
}
