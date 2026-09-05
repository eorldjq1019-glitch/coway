import React, { useState } from "react";
import { Copy, Check, Lock, Unlock, Send, AlertCircle, CheckCircle2, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { formatHqTabSeparated } from "@shared/intakeRules";
import { buildHqIntakeCopy } from "@/lib/hqIntakeCopy";

interface LeadIntakePanelProps {
  consultationId: string;
  onStatusChanged?: () => void;
}

export function LeadIntakePanel({ consultationId, onStatusChanged }: LeadIntakePanelProps) {
  const utils = trpc.useUtils();
  const { data: packet, isLoading } = trpc.intake.getPacketByConsultationId.useQuery({ consultationId });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [allCopied, setAllCopied] = useState(false);
  const [revealedAccount, setRevealedAccount] = useState<string | null>(null);

  const revealMutation = trpc.intake.revealSensitive.useMutation({
    onSuccess: (data) => {
      setRevealedAccount(data.plainText);
      toast.info("민감 계좌정보가 복호화되었습니다. (감사로그 기록됨)");
    },
    onError: (err) => toast.error(err.message || "복호화 실패"),
  });

  const submitHqMutation = trpc.intake.submitToHq.useMutation({
    onSuccess: () => {
      toast.success("코웨이 본사 전산 접수가 완료되었습니다.");
      utils.intake.getPacketByConsultationId.invalidate({ consultationId });
      onStatusChanged?.();
    },
    onError: (err) => toast.error(err.message || "본사 접수 실패"),
  });

  const confirmHqTransferredMutation = trpc.intake.confirmHqTransferred.useMutation({
    onSuccess: () => {
      toast.success("본사 이관 확인 및 민감정보 봉투 파기가 완료되었습니다.");
      utils.intake.getPacketByConsultationId.invalidate({ consultationId });
      onStatusChanged?.();
    },
    onError: (err) => toast.error(err.message || "이관 확인 실패"),
  });

  const updateStageMutation = trpc.intake.updateHqStage.useMutation({
    onSuccess: (res) => {
      toast.success(`진행 상태가 [${res.stage}]로 갱신되었습니다.`);
      onStatusChanged?.();
    },
    onError: (err) => toast.error(err.message || "상태 변경 실패"),
  });

  if (isLoading || !packet) return <div style={{ padding: "16px", color: "#64748b" }}>로딩 중...</div>;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleCopyAll = () => {
    const tabText = formatHqTabSeparated(packet.hqOrderedFields);
    navigator.clipboard.writeText(tabText);
    setAllCopied(true);
    toast.success("본사 전산 입력 순서(탭 구분)로 전체 복사되었습니다.");
    setTimeout(() => setAllCopied(false), 2000);
  };

  const handleCopyHqFormatted = () => {
    const formatted = buildHqIntakeCopy(packet.hqOrderedFields, {
      revealSensitive: Boolean(revealedAccount),
    });
    navigator.clipboard.writeText(formatted);
    toast.success("본사 홈페이지 입력용(라벨: 값) 포맷으로 복사되었습니다.");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      {/* 상태 헤더 */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px", borderRadius: "10px", backgroundColor: packet.isReady ? "#f0fdf4" : "#fff7ed", border: `1px solid ${packet.isReady ? "#bbf7d0" : "#fed7aa"}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {packet.isReady ? <CheckCircle2 size={18} color="#16a34a" /> : <AlertCircle size={18} color="#ea580c" />}
          <div>
            <span style={{ fontWeight: 700, fontSize: "13px", color: packet.isReady ? "#166534" : "#c2410c" }}>
              {packet.isReady ? "본사 접수 가능 (완결됨)" : `보완 필요 (${packet.missingKeys.length}건)`}
            </span>
            <span style={{ fontSize: "11px", color: "#64748b", marginLeft: "6px" }}>스키마 v{packet.schemaVersion}</span>
          </div>
        </div>
        <div style={{ display: "flex", gap: "6px" }}>
          <Button size="sm" onClick={handleCopyHqFormatted} variant="secondary" style={{ display: "flex", gap: "4px", fontSize: "12px" }}>
            <Copy size={14} />
            <span>본사 홈페이지 입력용 복사</span>
          </Button>
          <Button size="sm" onClick={handleCopyAll} variant="outline" style={{ display: "flex", gap: "4px", fontSize: "12px" }}>
            {allCopied ? <Check size={14} /> : <Copy size={14} />}
            <span>전체 복사 (본사 순서)</span>
          </Button>
        </div>
      </div>

      {/* hqOrder 순서대로 항목 리스트 */}
      <div style={{ display: "flex", flexDirection: "column", gap: "6px", maxHeight: "280px", overflowY: "auto" }}>
        {packet.hqOrderedFields.map(({ field, value }) => {
          const isSensitive = field.type === "sensitive";
          const displayVal = isSensitive ? (revealedAccount || (value ? `****-****-${String(value).slice(-4)}` : "미입력")) : (value || "-");
          return (
            <div key={field.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", borderRadius: "8px", backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", fontSize: "12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", width: "40%" }}>
                <span style={{ fontWeight: 700, color: "#0284c7" }}>#{field.hqOrder}</span>
                <span style={{ color: "#334155", fontWeight: 600 }}>{field.label}</span>
              </div>
              <div style={{ flex: 1, color: value ? "#0f172a" : "#94a3b8", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", padding: "0 8px" }}>
                {displayVal}
              </div>
              <div style={{ display: "flex", gap: "4px" }}>
                {isSensitive && !revealedAccount && value && (
                  <Button size="sm" variant="ghost" onClick={() => revealMutation.mutate({ consultationId })} style={{ height: "26px", padding: "0 8px", fontSize: "11px" }}>
                    <Lock size={12} style={{ marginRight: "2px" }} /> 열람
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => handleCopy(String(value || ""), field.key)} style={{ height: "26px", padding: "0 8px", fontSize: "11px" }}>
                  {copiedKey === field.key ? <Check size={12} color="#16a34a" /> : <Copy size={12} />}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* 액션 버튼들 */}
      <div style={{ display: "flex", gap: "8px", borderTop: "1px solid #f1f5f9", paddingTop: "12px", flexDirection: "column" }}>
        <Button
          onClick={() => submitHqMutation.mutate({ consultationId })}
          disabled={!packet.isReady || submitHqMutation.isPending}
          style={{ width: "100%", backgroundColor: packet.isReady ? "#0284c7" : "#94a3b8", color: "#fff", fontWeight: 700 }}
        >
          <Send size={15} style={{ marginRight: "6px" }} />
          코웨이 본사 접수 완료 (submitted-to-hq)
        </Button>
        <Button
          onClick={() => confirmHqTransferredMutation.mutate({ consultationId })}
          disabled={confirmHqTransferredMutation.isPending}
          variant="outline"
          style={{ width: "100%", borderColor: "#dc2626", color: "#dc2626", fontWeight: 700 }}
        >
          <Lock size={14} style={{ marginRight: "6px" }} />
          본사 이관 완료 확인 (봉투 파기)
        </Button>
      </div>

      {/* 본사 단계 전이 툴바 */}
      <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", fontSize: "11px" }}>
        {(["hq-review", "contract-sent", "install-scheduled", "installed"] as const).map((st) => (
          <Button
            key={st}
            size="sm"
            variant="outline"
            onClick={() => updateStageMutation.mutate({ consultationId, stage: st })}
            disabled={updateStageMutation.isPending}
            style={{ fontSize: "11px", height: "28px" }}
          >
            {st}
          </Button>
        ))}
      </div>
    </div>
  );
}
