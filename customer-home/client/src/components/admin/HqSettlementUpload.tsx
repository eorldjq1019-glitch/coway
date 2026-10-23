import React, { useState } from "react";
import { Upload, CheckCircle, AlertTriangle, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { withFeedback } from "@/lib/adminMutationFeedback";
import { adminPath } from "@/lib/adminPath";
import { toast } from "sonner";
import { PARTNER_OPS_TEXT } from "@/lib/partnerOpsText";
import { parseHqCsv } from "./hqCsvParse";
import { HqConfirmButton } from "./HqConfirmButton";

interface HqSettlementUploadProps {
  yearMonth: string;
  onMatchSuccess?: () => void;
}

export function HqSettlementUpload({ yearMonth, onMatchSuccess }: HqSettlementUploadProps) {
  const [csvText, setCsvText] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState<"matched" | "onlyHq" | "onlyOurs" | "unmapped">("matched");
  const [matchResult, setMatchResult] = useState<any | null>(null);

  const matchHqMutation = trpc.partnerSettlement.matchHq.useMutation();

  const handleParseAndUpload = () => {
    if (!csvText.trim()) return;
    const { rows: parsed, skipped } = parseHqCsv(csvText);
    if (skipped > 0) toast.error(PARTNER_OPS_TEXT.hqSkipped(skipped));
    if (parsed.length === 0) return;
    const rows = parsed.map((r, i) => ({
      id: `hq-${yearMonth}-${i + 1}`,
      sellerCode: r.sellerCode,
      orderDate: r.receivedAt,
      modelName: r.modelName,
      status: r.status || "완료",
      settlementAmount: r.amount,
    }));
    matchHqMutation.mutate(
      { yearMonth, rows },
      withFeedback(undefined, {
        success: `본사 실적표 ${rows.length}건 대조 완료`,
        error: (err: any) => `대조 실패: ${err?.message || "알 수 없는 오류"}`,
        onSuccess: (res: any) => {
          setMatchResult(res);
          onMatchSuccess?.();
        },
      })
    );
  };

  return (
    <div className="inline-block">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setShowModal(true)}
        className="flex items-center gap-1.5"
      >
        <Upload size={13} /> HQ CSV
      </Button>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-[var(--admin-card)] border border-[var(--admin-card-border)] rounded-xl shadow-md w-full max-w-2xl max-h-[90vh] flex flex-col p-5 overflow-hidden text-[var(--admin-text-main)]">
            <div className="flex justify-between items-center pb-3 border-b border-[var(--admin-card-border)]">
              <h3 className="font-bold text-[var(--admin-text-main)] text-base flex items-center gap-2">
                <Upload size={16} className="text-[var(--admin-warning-text)]" />
                본사 실적표 대조 및 업로드 ({yearMonth})
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)] text-sm font-semibold"
              >
                닫기
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-4 text-sm text-[var(--admin-text-main)]">
              <div>
                <label className="block text-xs font-semibold text-[var(--admin-text-muted)] mb-1">
                  실적표 CSV 붙여넣기 (헤더: 판매인코드, 접수일, 정산액, 모델명, 상태)
                </label>
                <textarea
                  className="w-full h-28 border border-[var(--admin-card-border)] bg-[var(--admin-bg)] rounded-md p-2 text-xs font-mono text-[var(--admin-text-main)] focus:ring-1 focus:ring-[var(--admin-accent)]"
                  placeholder="sellerCode,orderDate,settlementAmount,modelName,status&#10;CW1001,2026-08-10,50000,아이콘2,설치완료"
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2 items-center">
                {matchResult && (
                  <HqConfirmButton yearMonth={yearMonth} onSuccess={onMatchSuccess} />
                )}
                <Button
                  size="sm"
                  onClick={handleParseAndUpload}
                  disabled={matchHqMutation.isPending || !csvText.trim()}
                  className="bg-[var(--admin-warning)] hover:opacity-90 text-[var(--admin-on-accent)]"
                >
                  {matchHqMutation.isPending ? "대조 중..." : "실적 대조 실행"}
                </Button>
              </div>

              {matchResult && (
                <div className="border border-[var(--admin-card-border)] rounded-lg p-3 bg-[var(--admin-bg)] space-y-3">
                  <div className="flex gap-2 border-b border-[var(--admin-card-border)] pb-2">
                    {(
                      [
                        { key: "matched", label: "매칭 성공", count: matchResult.matched?.length ?? 0, icon: CheckCircle },
                        { key: "onlyHq", label: "본사 전용", count: matchResult.onlyHq?.length ?? 0, icon: AlertTriangle },
                        { key: "onlyOurs", label: "당사 전용", count: matchResult.onlyOurs?.length ?? 0, icon: HelpCircle },
                        { key: "unmapped", label: "미등록", count: matchResult.unmapped?.length ?? 0, icon: AlertTriangle },
                      ] as const
                    ).map(({ key, label, count, icon: Icon }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setActiveTab(key)}
                        className={`px-3 py-1 rounded text-xs font-medium flex items-center gap-1 ${
                          activeTab === key ? "bg-[var(--admin-warning)] text-[var(--admin-on-accent)]" : "bg-[var(--admin-card)] text-[var(--admin-text-muted)] border border-[var(--admin-card-border)]"
                        }`}
                      >
                        <Icon size={12} /> {label} ({count})
                      </button>
                    ))}
                  </div>

                  <div className="max-h-48 overflow-y-auto text-xs bg-[var(--admin-card)] rounded border border-[var(--admin-card-border)] p-2">
                    {activeTab === "matched" && (
                      <div className="space-y-1">
                        {matchResult.matched?.map((m: any, idx: number) => (
                          <div key={idx} className="flex justify-between py-1 border-b border-[var(--admin-card-border)] last:border-none">
                            <span>{m.hq.sellerCode} ({m.hq.orderDate})</span>
                            <span className="text-[var(--admin-text-muted)] font-mono">
                              오차 {m.diffDays}일 <span style={{ color: "var(--admin-text-muted)" }} aria-hidden="true">|</span> 본사 {m.hq.settlementAmount.toLocaleString()}원
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {activeTab === "onlyHq" && (
                      <div className="space-y-1">
                        {matchResult.onlyHq?.map((h: any, idx: number) => (
                          <div key={idx} className="flex justify-between py-1 border-b border-[var(--admin-card-border)] last:border-none text-[var(--admin-warning-text)]">
                            <span>{h.sellerCode} ({h.orderDate})</span>
                            <span className="font-mono">{h.settlementAmount.toLocaleString()}원</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {activeTab === "onlyOurs" && (
                      <div className="space-y-1">
                        {matchResult.onlyOurs?.map((o: any, idx: number) => (
                          <div key={idx} className="flex justify-between py-1 border-b border-[var(--admin-card-border)] last:border-none text-[var(--admin-accent-text)]">
                            <span>{o.sellerCode} ({o.orderDate})</span>
                            <span className="font-mono">{o.customerName}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {activeTab === "unmapped" && (
                      <div className="space-y-1">
                        {matchResult.unmapped?.map((u: any, idx: number) => (
                          <div key={idx} className="flex justify-between items-center py-1 border-b border-[var(--admin-card-border)] last:border-none text-[var(--admin-danger-text)]">
                            <span>{u.sellerCode} ({u.orderDate})</span>
                            <a
                              href={adminPath(`/partner-hub?registerCode=${encodeURIComponent(u.sellerCode)}`)}
                              className="text-xs text-[var(--admin-accent-text)] underline font-medium hover:opacity-80"
                              target="_blank"
                              rel="noreferrer"
                            >
                              코드 등록
                            </a>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
