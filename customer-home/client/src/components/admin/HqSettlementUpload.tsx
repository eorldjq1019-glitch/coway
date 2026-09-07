import React, { useState } from "react";
import { Upload, CheckCircle, AlertTriangle, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { withFeedback } from "@/lib/adminMutationFeedback";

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
    const lines = csvText.trim().split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) return;

    // Header & data parsing
    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((s) => s.trim().replace(/^"|"$/g, ""));
      if (cols.length < 3) continue;
      const [sellerCode, orderDate, amountStr, modelName, status] = cols;
      const settlementAmount = parseInt(amountStr, 10) || 0;
      rows.push({
        id: `hq-${yearMonth}-${i}`,
        sellerCode: sellerCode || "",
        orderDate: orderDate || "",
        modelName: modelName || "",
        status: status || "완료",
        settlementAmount,
      });
    }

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
        <Upload size={13} /> 본사 실적표 업로드
      </Button>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col p-5 overflow-hidden">
            <div className="flex justify-between items-center pb-3 border-b border-gray-100">
              <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                <Upload size={16} className="text-amber-600" />
                본사 실적표 대조 및 업로드 ({yearMonth})
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600 text-sm font-semibold"
              >
                닫기
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-4 text-sm text-gray-700">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  실적표 CSV 붙여넣기 (헤더: 판매인코드, 접수일, 정산액, 모델명, 상태)
                </label>
                <textarea
                  className="w-full h-28 border border-gray-300 rounded-md p-2 text-xs font-mono focus:ring-1 focus:ring-amber-500"
                  placeholder="sellerCode,orderDate,settlementAmount,modelName,status&#10;CW1001,2026-08-10,50000,아이콘2,설치완료"
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                />
              </div>

              <div className="flex justify-end">
                <Button
                  size="sm"
                  onClick={handleParseAndUpload}
                  disabled={matchHqMutation.isPending || !csvText.trim()}
                  className="bg-amber-600 hover:bg-amber-700 text-white"
                >
                  {matchHqMutation.isPending ? "대조 중..." : "실적 대조 실행"}
                </Button>
              </div>

              {matchResult && (
                <div className="border border-gray-200 rounded-lg p-3 bg-gray-50 space-y-3">
                  <div className="flex gap-2 border-b border-gray-200 pb-2">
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
                          activeTab === key ? "bg-amber-600 text-white" : "bg-white text-gray-600 border"
                        }`}
                      >
                        <Icon size={12} /> {label} ({count})
                      </button>
                    ))}
                  </div>

                  <div className="max-h-48 overflow-y-auto text-xs bg-white rounded border border-gray-200 p-2">
                    {activeTab === "matched" && (
                      <div className="space-y-1">
                        {matchResult.matched?.map((m: any, idx: number) => (
                          <div key={idx} className="flex justify-between py-1 border-b border-gray-100 last:border-none">
                            <span>{m.hq.sellerCode} ({m.hq.orderDate})</span>
                            <span className="text-gray-500 font-mono">
                              오차 {m.diffDays}일 | 본사 {m.hq.settlementAmount.toLocaleString()}원
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {activeTab === "onlyHq" && (
                      <div className="space-y-1">
                        {matchResult.onlyHq?.map((h: any, idx: number) => (
                          <div key={idx} className="flex justify-between py-1 border-b border-gray-100 last:border-none text-amber-700">
                            <span>{h.sellerCode} ({h.orderDate})</span>
                            <span className="font-mono">{h.settlementAmount.toLocaleString()}원</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {activeTab === "onlyOurs" && (
                      <div className="space-y-1">
                        {matchResult.onlyOurs?.map((o: any, idx: number) => (
                          <div key={idx} className="flex justify-between py-1 border-b border-gray-100 last:border-none text-blue-700">
                            <span>{o.sellerCode} ({o.orderDate})</span>
                            <span className="font-mono">{o.customerName}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {activeTab === "unmapped" && (
                      <div className="space-y-1">
                        {matchResult.unmapped?.map((u: any, idx: number) => (
                          <div key={idx} className="flex justify-between items-center py-1 border-b border-gray-100 last:border-none text-red-600">
                            <span>{u.sellerCode} ({u.orderDate})</span>
                            <a
                              href={`/admin/partner-hub?registerCode=${encodeURIComponent(u.sellerCode)}`}
                              className="text-xs text-blue-600 underline font-medium hover:text-blue-800"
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
