import { Download, Calculator, FileSpreadsheet, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import "./AdminReferralSettlementCard.css";

interface Props {
  totalUsages: number;
  referrals: any[];
}

export function AdminReferralSettlementCard({ totalUsages, referrals }: Props) {
  const COMMISSION_PER_CONTRACT = 50000;
  const grossCommission = totalUsages * COMMISSION_PER_CONTRACT;
  const incomeTax = Math.floor(grossCommission * 0.03); // 사업소득세 3%
  const localTax = Math.floor(grossCommission * 0.003); // 지방소득세 0.3%
  const totalTax = incomeTax + localTax; // 총 공제 3.3%
  const netCommission = grossCommission - totalTax; // 실수령액 96.7%

  const handleExportCsv = () => {
    if (!referrals.length) {
      toast.error("다운로드할 파트너스 정산 내역이 없습니다.");
      return;
    }

    const headers = ["추천인코드", "유치건수", "총지급액(원)", "소득세3%(원)", "지방소득세0.3%(원)", "실지급액96.7%(원)", "등록일자"];
    const rows = referrals.map((r) => {
      const gross = (r.usageCount || 0) * COMMISSION_PER_CONTRACT;
      const itax = Math.floor(gross * 0.03);
      const ltax = Math.floor(gross * 0.003);
      const net = gross - (itax + ltax);
      return [
        r.code,
        r.usageCount || 0,
        gross,
        itax,
        ltax,
        net,
        new Date(r.createdAt).toISOString().split("T")[0],
      ];
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `COWAY_파트너스_정산내역_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("파트너스 세무 정산서 CSV 다운로드가 완료되었습니다.");
  };

  return (
    <section className="admin-settlement-card">
      <div className="admin-settlement-head">
        <div>
          <strong style={{ fontSize: "14px", color: "#1f2937", display: "flex", alignItems: "center", gap: "6px" }}>
            <Calculator size={16} color="#a25530" /> 당월 파트너스 세무 정산 명세서 (원천징수 3.3%)
          </strong>
          <small style={{ color: "#6b7280" }}>개인 파트너스 사업소득세(3%) 및 지방소득세(0.3%)를 공제한 실수령액을 집계합니다.</small>
        </div>

        <Button size="sm" variant="outline" onClick={handleExportCsv} style={{ borderColor: "#059669", color: "#059669" }}>
          <Download size={13} className="mr-1" /> 정산서 CSV 다운로드
        </Button>
      </div>

      <div className="admin-settlement-grid">
        <div className="admin-settlement-box">
          <span className="admin-settlement-label">총 확정 수수료</span>
          <span className="admin-settlement-val">{grossCommission.toLocaleString()}원</span>
          <small style={{ fontSize: "10px", color: "#8c796d" }}>건당 50,000원 기준</small>
        </div>

        <div className="admin-settlement-box">
          <span className="admin-settlement-label">소득세 (3.0%)</span>
          <span className="admin-settlement-val" style={{ color: "#dc2626" }}>-{incomeTax.toLocaleString()}원</span>
          <small style={{ fontSize: "10px", color: "#8c796d" }}>국세청 원천징수</small>
        </div>

        <div className="admin-settlement-box">
          <span className="admin-settlement-label">지방소득세 (0.3%)</span>
          <span className="admin-settlement-val" style={{ color: "#dc2626" }}>-{localTax.toLocaleString()}원</span>
          <small style={{ fontSize: "10px", color: "#8c796d" }}>지자체 세액</small>
        </div>

        <div className="admin-settlement-box highlight">
          <span className="admin-settlement-label">파트너스 총 실수령액</span>
          <span className="admin-settlement-val accent">{netCommission.toLocaleString()}원</span>
          <small style={{ fontSize: "10px", color: "#a25530" }}>실지급 기준 (96.7%)</small>
        </div>
      </div>

      <div className="admin-settlement-notice">
        ※ <strong>법정 면책 고지</strong>: 최종 정산금은 본사 렌탈 심사 통과 및 설치 완료 건에 한해 세무 공제(3.3%) 후 익월 15일에 지급됩니다.
      </div>
    </section>
  );
}
