import { useState } from "react";
import { Download, Calendar, DollarSign, AlertCircle, RefreshCw } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { withFeedback } from "@/lib/adminMutationFeedback";
import { monthKeyKst } from "@shared/kst";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { HqSettlementUpload } from "./HqSettlementUpload";
import { ReferralCodeToggleList } from "./ReferralCodeToggleList";
import { ConfirmActionDialog } from "./ConfirmActionDialog";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";

interface AdminReferralSettlementCardProps {
  totalUsages?: number;
  referrals?: any[];
}

export function AdminReferralSettlementCard({ totalUsages: _totalUsages, referrals: _referrals }: AdminReferralSettlementCardProps = {}) {
  const currentYm = monthKeyKst();
  const [yearMonth, setYearMonth] = useState(currentYm);
  const [editingCodes, setEditingCodes] = useState<Record<string, string>>({});
  const [showConfirm, setShowConfirm] = useState(false);

  const query = trpc.partnerAdmin.settlementSummary.useQuery({ yearMonth });
  const codesQuery = trpc.partnerAdmin.referralCodes.useQuery();
  const exportCsv = trpc.partnerAdmin.exportSettlementCsv.useMutation();
  const updateCodeMutation = trpc.partnerSettlement.updatePartnerCowaySellerCode.useMutation();

  const codeMap = new Map((codesQuery.data ?? []).map((c: any) => [c.code, c]));
  const data = query.data;
  const isUnconfigured = data && "configured" in data && data.configured === false;
  const records = !isUnconfigured && data && "records" in data ? data.records ?? [] : [];

  const handleDownloadCsv = () => {
    const [year, month] = yearMonth.split("-").map(Number);
    exportCsv.mutate(
      { year, month },
      withFeedback(undefined, {
        success: "국세청 양식 CSV가 다운로드되었습니다.",
        error: (err: any) => `CSV 다운로드 실패: ${err?.message || "알 수 없는 오류"}`,
        onSuccess: (res: any) => {
          const blob = new Blob([res.csvContent], { type: "text/csv;charset=utf-8;" });
          const url = URL.createObjectURL(blob);
          const a = Object.assign(document.createElement("a"), { href: url, download: res.fileName });
          a.click();
          URL.revokeObjectURL(url);
        },
      })
    );
  };

  return (
    <div style={{ background: "var(--admin-card)", border: "1px solid var(--admin-card-border)", borderRadius: "10px", padding: "20px", display: "flex", flexDirection: "column", gap: "16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
        <div>
          <h2 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "var(--admin-text-main)", display: "flex", alignItems: "center", gap: "6px" }}>
            <DollarSign size={18} style={{ color: "var(--admin-accent-text)" }} /> 세컨드잡 월별 정산 집계 (3.3% 원천징수)
          </h2>
          <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: "2px 0 0" }}>
            소득세 3% + 지방소득세 0.3% 원천징수 후 96.7% 실수령액 자동 계산
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <Calendar size={14} style={{ color: "var(--admin-text-muted)" }} />
            <input
              type="month"
              value={yearMonth}
              onChange={(e) => setYearMonth(e.target.value)}
              style={{ height: "34px", padding: "0 8px", borderRadius: "6px", border: "1px solid #d1d5db", fontSize: "13px" }}
            />
          </div>
          <Button variant="outline" size="sm" onClick={() => query.refetch()} disabled={query.isFetching}>
            <RefreshCw size={13} className={query.isFetching ? "animate-spin mr-1" : "mr-1"} /> 새로고침
          </Button>
          <HqSettlementUpload yearMonth={yearMonth} onMatchSuccess={() => query.refetch()} />
          <Button size="sm" onClick={() => setShowConfirm(true)} disabled={exportCsv.isPending}>
            <Download size={13} className="mr-1" /> 국세청 양식 CSV 다운로드
          </Button>
        </div>
      </div>

      <ConfirmActionDialog
        open={showConfirm}
        onOpenChange={setShowConfirm}
        title={CONFIRM_TEXT.taxSettlementCsv.title}
        description={CONFIRM_TEXT.taxSettlementCsv.description}
        confirmLabel={CONFIRM_TEXT.taxSettlementCsv.confirmLabel}
        cancelLabel={CONFIRM_TEXT.cancel}
        pending={exportCsv.isPending}
        onConfirm={() => { setShowConfirm(false); handleDownloadCsv(); }}
      />

      <ReferralCodeToggleList />

      {isUnconfigured && (
        <div style={{ background: "var(--admin-warning-soft)", border: "1px solid var(--admin-warning-border, #fde68a)", borderRadius: "8px", padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", color: "var(--admin-warning-text)" }}>
          <AlertCircle size={16} />
          <span style={{ fontSize: "13px", fontWeight: 600 }}>{ADMIN_STATE_TEXT.commissionNotConfiguredNotice}</span>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "12px" }}>
        <div style={{ background: "var(--admin-bg)", border: "1px solid #f2e1d7", borderRadius: "8px", padding: "12px 16px" }}>
          <span style={{ fontSize: "11px", color: "var(--admin-accent-text)", fontWeight: 600 }}>총 실적 건수</span>
          <div style={{ fontSize: "20px", fontWeight: 800, color: "var(--admin-accent-text)", marginTop: "2px" }}>{(!isUnconfigured && data && 'totalDeals' in data ? data.totalDeals : 0)}건</div>
        </div>
        <div style={{ background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)", borderRadius: "8px", padding: "12px 16px" }}>
          <span style={{ fontSize: "11px", color: "var(--admin-text-muted)", fontWeight: 600 }}>총 지급액 (세전)</span>
          <div style={{ fontSize: "18px", fontWeight: 700, color: "var(--admin-text-main)", marginTop: "2px" }}>{(!isUnconfigured && data && 'totalGrossAmount' in data ? data.totalGrossAmount : 0).toLocaleString()}원</div>
        </div>
        <div style={{ background: "var(--admin-danger-soft)", border: "1px solid var(--admin-danger-soft)", borderRadius: "8px", padding: "12px 16px" }}>
          <span style={{ fontSize: "11px", color: "var(--admin-danger-text)", fontWeight: 600 }}>원천징수세액 (3.3%)</span>
          <div style={{ fontSize: "18px", fontWeight: 700, color: "var(--admin-danger-text)", marginTop: "2px" }}>{(!isUnconfigured && data && 'totalTaxAmount' in data ? data.totalTaxAmount : 0).toLocaleString()}원</div>
        </div>
        <div style={{ background: "var(--admin-bg)", border: "1px solid #dcfce7", borderRadius: "8px", padding: "12px 16px" }}>
          <span style={{ fontSize: "11px", color: "var(--admin-success-text)", fontWeight: 600 }}>실수령 합계 (96.7%)</span>
          <div style={{ fontSize: "20px", fontWeight: 800, color: "var(--admin-success-text)", marginTop: "2px" }}>{(!isUnconfigured && data && 'totalNetAmount' in data ? data.totalNetAmount : 0).toLocaleString()}원</div>
        </div>
      </div>

      {/* Detail Table */}
      <div style={{ overflowX: "auto", maxWidth: "100%" }}>
        <div style={{ border: "1px solid var(--admin-card-border)", borderRadius: "8px", overflowX: "auto", maxWidth: "100%" }}>
        <table style={{ width: "100%", minWidth: "760px", borderCollapse: "collapse", fontSize: "13px", textAlign: "left" }}>
          <thead>
            <tr style={{ backgroundColor: "var(--admin-bg)", borderBottom: "1px solid var(--admin-card-border)", color: "var(--admin-text-muted)", fontSize: "12px" }}>
              <th style={{ padding: "10px 14px", fontWeight: 600 }}>추천인 코드</th>
              <th style={{ padding: "10px 14px", fontWeight: 600 }}>파트너명</th>
              <th style={{ padding: "10px 14px", fontWeight: 600 }}>본사 판매인코드 (전산등록)</th>
              <th style={{ padding: "10px 14px", fontWeight: 600, textAlign: "right" }}>유치 건수</th>
              <th style={{ padding: "10px 14px", fontWeight: 600, textAlign: "right" }}>총 지급액</th>
              <th style={{ padding: "10px 14px", fontWeight: 600, textAlign: "right" }}>원천징수 (3.3%)</th>
              <th style={{ padding: "10px 14px", fontWeight: 600, textAlign: "right" }}>실수령액 (96.7%)</th>
              <th style={{ padding: "10px 14px", fontWeight: 600, textAlign: "center" }}>지급 상태</th>
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: "center", padding: "32px 0", color: "var(--admin-text-muted)" }}>
                  선택한 월({yearMonth})에 집계된 세컨드잡 정산 내역이 없습니다.
                </td>
              </tr>
            ) : (
              records.map((r) => {
                const partner = codeMap.get(r.code);
                const val = editingCodes[r.code] ?? partner?.cowaySellerCode ?? "";
                const isRegistered = Boolean(partner?.cowayRegisteredAt || partner?.cowaySellerCode);
                return (
                  <tr key={r.code} style={{ borderBottom: "1px solid var(--admin-bg)" }}>
                    <td style={{ padding: "10px 14px", fontWeight: 600, color: "var(--admin-text-main)" }}>{r.code}</td>
                    <td style={{ padding: "10px 14px", color: "var(--admin-text-main)" }}>{r.partnerName}</td>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <input
                          type="text"
                          placeholder="본사코드"
                          value={val}
                          onChange={(e) => setEditingCodes((prev) => ({ ...prev, [r.code]: e.target.value }))}
                          style={{ width: "90px", height: "26px", padding: "0 6px", fontSize: "12px", border: "1px solid #d1d5db", borderRadius: "4px" }}
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          style={{ height: "26px", padding: "0 8px", fontSize: "11px" }}
                          disabled={updateCodeMutation.isPending || !val.trim()}
                          onClick={() => updateCodeMutation.mutate(
                            { code: r.code, cowaySellerCode: val.trim() },
                            withFeedback(undefined, { success: "판매인코드가 등록되었습니다.", onSuccess: () => codesQuery.refetch() })
                          )}
                        >
                          {isRegistered ? "등록완료" : "전산 등록 완료"}
                        </Button>
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px", textAlign: "right", fontWeight: 600, color: "var(--admin-accent-text)" }}>{r.usageCount}건</td>
                    <td style={{ padding: "10px 14px", textAlign: "right", color: "var(--admin-text-main)" }}>{r.grossAmount.toLocaleString()}원</td>
                    <td style={{ padding: "10px 14px", textAlign: "right", color: "var(--admin-danger-text)" }}>{(r.incomeTax + r.localIncomeTax).toLocaleString()}원</td>
                    <td style={{ padding: "10px 14px", textAlign: "right", fontWeight: 700, color: "var(--admin-success-text)" }}>{r.netPayout.toLocaleString()}원</td>
                    <td style={{ padding: "10px 14px", textAlign: "center" }}>
                      <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: "12px", fontSize: "11px", fontWeight: 600, background: "var(--admin-warning-soft)", color: "var(--admin-warning-text)" }}>
                        지급예정
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}
