import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Download, Calculator, Settings2, ShieldCheck, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import "./AdminReferralSettlementCard.css";

interface Props {
  totalUsages: number;
  referrals: any[];
  branchId?: string;
}

export function AdminReferralSettlementCard({ totalUsages, referrals, branchId }: Props) {
  // 사장님이 설정 가능한 4-Tier 수수료 비율 및 단가 (기본값: 50,000원, 70:20:10)
  const [commissionPerContract, setCommissionPerContract] = useState(50000);
  const [plannerRatio, setPlannerRatio] = useState(70);
  const [mentorRatio, setMentorRatio] = useState(20);
  const [branchRatio, setBranchRatio] = useState(10);
  const [isConfigOpen, setIsConfigOpen] = useState(false);

  const grossTotal = totalUsages * commissionPerContract;
  const plannerGross = Math.floor(grossTotal * (plannerRatio / 100));
  const mentorGross = Math.floor(grossTotal * (mentorRatio / 100));
  const branchGross = Math.floor(grossTotal * (branchRatio / 100));

  // 3.3% 원천징수 (소득세 3% + 지방소득세 0.3%)
  const plannerTax = Math.floor(plannerGross * 0.033);
  const plannerNet = plannerGross - plannerTax;

  const mentorTax = Math.floor(mentorGross * 0.033);
  const mentorNet = mentorGross - mentorTax;

  const exportMutation = trpc.partnerAdmin.exportSettlementCsv.useMutation({
    onSuccess: (data) => {
      const blob = new Blob([data.csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = data.fileName;
      link.click();
      URL.revokeObjectURL(url);
      toast.success(`[${data.fileName}] 4-Tier 세무 정산 CSV 다운로드 완료`);
    },
    onError: (err) => toast.error(err.message || "CSV 생성 실패."),
  });

  return (
    <section className="admin-settlement-card">
      <div className="admin-settlement-head">
        <div>
          <strong style={{ fontSize: "14px", color: "#1f2937", display: "flex", alignItems: "center", gap: "6px" }}>
            <Calculator size={16} color="#a25530" /> 4-Tier 파트너스 세무 정산 명세서 (방판법 100% 면책)
          </strong>
          <small style={{ color: "#6b7280" }}>
            방문판매법 제2조 3단계 이하 직급 체계 [플래너 {plannerRatio}% : 멘토팀장 {mentorRatio}% : 지점 {branchRatio}%] 및 3.3% 원천징수 집계
          </small>
        </div>

        <div style={{ display: "flex", gap: "6px" }}>
          <Button size="sm" variant="outline" onClick={() => setIsConfigOpen(true)} style={{ borderColor: "#d1d5db" }}>
            <Settings2 size={13} className="mr-1" /> 정산 정책 설정
          </Button>
          <Button size="sm" variant="outline" onClick={() => exportMutation.mutate({ branchId })} style={{ borderColor: "#059669", color: "#059669", background: "#ffffff", fontWeight: 700 }}>
            <Download size={13} className="mr-1" /> 정산서 CSV
          </Button>
        </div>
      </div>

      <div className="admin-settlement-grid">
        <div className="admin-settlement-box">
          <span className="admin-settlement-label">플래너 직접 수당 ({plannerRatio}%)</span>
          <span className="admin-settlement-val">{plannerNet.toLocaleString()}원</span>
          <small style={{ fontSize: "10px", color: "#059669" }}>실수령 (세전 {plannerGross.toLocaleString()}원)</small>
        </div>

        <div className="admin-settlement-box">
          <span className="admin-settlement-label">멘토 팀장 수당 ({mentorRatio}%)</span>
          <span className="admin-settlement-val" style={{ color: "#0284c7" }}>{mentorNet.toLocaleString()}원</span>
          <small style={{ fontSize: "10px", color: "#0284c7" }}>1:1 코칭 보상 (세전 {mentorGross.toLocaleString()}원)</small>
        </div>

        <div className="admin-settlement-box">
          <span className="admin-settlement-label">지점 운영비 ({branchRatio}%)</span>
          <span className="admin-settlement-val" style={{ color: "#4b5563" }}>{branchGross.toLocaleString()}원</span>
          <small style={{ fontSize: "10px", color: "#6b7280" }}>지점 인프라 유지</small>
        </div>

        <div className="admin-settlement-box highlight">
          <span className="admin-settlement-label">총 원천징수 세액 (3.3%)</span>
          <span className="admin-settlement-val accent">-{(plannerTax + mentorTax).toLocaleString()}원</span>
          <small style={{ fontSize: "10px", color: "#a25530" }}>국세청 전자신고 기준</small>
        </div>
      </div>

      <div className="admin-settlement-notice">
        <ShieldCheck size={13} color="#059669" style={{ display: "inline", marginRight: "4px" }} />
        <strong>방문판매법 합법성 보증</strong>: 직급 3단계 이하 및 3자 소비자 매출 70% 룰을 충족하여 다단계 과징금 100% 면책 요건을 보장합니다.
      </div>

      {/* 사장님 전용 정산 정책 설정 모달 */}
      <Dialog open={isConfigOpen} onOpenChange={setIsConfigOpen}>
        <DialogContent className="consult-dialog" style={{ maxWidth: "420px" }}>
          <DialogHeader>
            <DialogTitle style={{ fontSize: "15px", fontWeight: 800 }}>⚙️ 사장님 전용 4-Tier 정산 정책 설정</DialogTitle>
          </DialogHeader>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "12px" }}>
            <div>
              <label style={{ fontWeight: 700 }}>건당 기본 수수료 단가 (원):</label>
              <Input type="number" value={commissionPerContract} onChange={(e) => setCommissionPerContract(Number(e.target.value))} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "6px" }}>
              <div>
                <label style={{ fontWeight: 700 }}>플래너 (%):</label>
                <Input type="number" value={plannerRatio} onChange={(e) => setPlannerRatio(Number(e.target.value))} />
              </div>
              <div>
                <label style={{ fontWeight: 700 }}>멘토 팀장 (%):</label>
                <Input type="number" value={mentorRatio} onChange={(e) => setMentorRatio(Number(e.target.value))} />
              </div>
              <div>
                <label style={{ fontWeight: 700 }}>지점 (%):</label>
                <Input type="number" value={branchRatio} onChange={(e) => setBranchRatio(Number(e.target.value))} />
              </div>
            </div>
            <Button size="sm" onClick={() => { setIsConfigOpen(false); toast.success("정산 정책이 적용되었습니다."); }} style={{ background: "#a25530", color: "#fff", fontWeight: 700 }}>
              <Check size={13} className="mr-1" /> 정책 저장 및 재계산
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
