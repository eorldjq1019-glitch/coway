import React, { useState } from "react";
import { Copy, Check, Lock, Send, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { formatHqTabSeparated } from "@shared/intakeRules";
import { buildHqIntakeCopy } from "@/lib/hqIntakeCopy";
import { useI18n } from "@/lib/i18n/useI18n";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from "@/components/ui/alert-dialog";
import "./LeadIntakePanel.css";

interface LeadIntakePanelProps {
  consultationId: string;
  onStatusChanged?: () => void;
}

export function LeadIntakePanel({ consultationId, onStatusChanged }: LeadIntakePanelProps) {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const { data: packet, isLoading } = trpc.intake.getPacketByConsultationId.useQuery({ consultationId });
  const retentionQuery = trpc.intake?.getSensitiveRetentionDays?.useQuery ? trpc.intake.getSensitiveRetentionDays.useQuery() : ({ data: { days: 60 } } as any);
  const sensitiveDays = retentionQuery.data?.days ?? 60;
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [allCopied, setAllCopied] = useState(false);
  const [revealedAccount, setRevealedAccount] = useState<string | null>(null);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);

  const revealMutation = trpc.intake.revealSensitive.useMutation({
    onSuccess: (data) => { setRevealedAccount(data.plainText); toast.info("민감 계좌정보가 복호화되었습니다. (감사로그 기록됨)"); },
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
      toast.success(t("admin.intake.transferredToast"));
      utils.intake.getPacketByConsultationId.invalidate({ consultationId });
      onStatusChanged?.();
    },
    onError: (err) => toast.error(err.message || "이관 확인 실패"),
  });

  const updateStageMutation = trpc.intake.updateHqStage.useMutation({
    onSuccess: (res) => { toast.success(`진행 상태가 [${res.stage}]로 갱신되었습니다.`); onStatusChanged?.(); },
    onError: (err) => toast.error(err.message || "상태 변경 실패"),
  });

  if (isLoading || !packet) return <div style={{ padding: "16px", color: "var(--muted-foreground)" }}>로딩 중...</div>;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleCopyAll = () => {
    navigator.clipboard.writeText(formatHqTabSeparated(packet.hqOrderedFields));
    setAllCopied(true);
    toast.success("본사 전산 입력 순서(탭 구분)로 전체 복사되었습니다.");
    setTimeout(() => setAllCopied(false), 2000);
  };

  const handleCopyHqFormatted = () => {
    navigator.clipboard.writeText(buildHqIntakeCopy(packet.hqOrderedFields, { revealSensitive: Boolean(revealedAccount) }));
    toast.success("본사 홈페이지 입력용(라벨: 값) 포맷으로 복사되었습니다.");
  };

  return (
    <div className="lead-intake-container">
      <div className={`lead-intake-status-header ${packet.isReady ? "" : "is-pending"}`}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {packet.isReady ? <CheckCircle2 size={18} color="var(--primary)" /> : <AlertCircle size={18} color="var(--destructive)" />}
          <div>
            <span className="lead-intake-status-title">
              {packet.isReady ? "본사 접수 가능 (완결됨)" : `보완 필요 (${packet.missingKeys.length}건)`}
            </span>
            <span style={{ fontSize: "11px", color: "var(--muted-foreground)", marginLeft: "6px" }}>스키마 v{packet.schemaVersion}</span>
          </div>
        </div>
        <div style={{ display: "flex", gap: "6px" }}>
          <Button size="sm" onClick={handleCopyHqFormatted} variant="secondary" style={{ display: "flex", gap: "4px", fontSize: "12px" }}>
            <Copy size={14} /><span>본사 홈페이지 입력용 복사</span>
          </Button>
          <Button size="sm" onClick={handleCopyAll} variant="outline" style={{ display: "flex", gap: "4px", fontSize: "12px" }}>
            {allCopied ? <Check size={14} /> : <Copy size={14} />}<span>전체 복사 (본사 순서)</span>
          </Button>
        </div>
      </div>

      <div className="lead-intake-field-list">
        {packet.hqOrderedFields.map(({ field, value }) => {
          const isSensitive = field.type === "sensitive";
          const displayVal = isSensitive ? (revealedAccount || (value ? `****-****-${String(value).slice(-4)}` : "미입력")) : (value || "-");
          return (
            <div key={field.key} className="lead-intake-field-row">
              <div style={{ display: "flex", alignItems: "center", gap: "6px", width: "40%" }}>
                <span className="lead-intake-field-order">#{field.hqOrder}</span>
                <span className="lead-intake-field-label">{field.label}</span>
              </div>
              <div className={`lead-intake-field-val ${value ? "" : "is-empty"}`}>{displayVal}</div>
              <div style={{ display: "flex", gap: "4px" }}>
                {isSensitive && !revealedAccount && value && (
                  <Button size="sm" variant="ghost" onClick={() => revealMutation.mutate({ consultationId })} style={{ height: "26px", padding: "0 8px", fontSize: "11px" }}>
                    <Lock size={12} style={{ marginRight: "2px" }} /> 열람
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => handleCopy(String(value || ""), field.key)} style={{ height: "26px", padding: "0 8px", fontSize: "11px" }}>
                  {copiedKey === field.key ? <Check size={12} color="var(--primary)" /> : <Copy size={12} />}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="lead-intake-actions">
        <Button
          onClick={() => submitHqMutation.mutate({ consultationId })}
          disabled={!packet.isReady || submitHqMutation.isPending}
          style={{ width: "100%", backgroundColor: packet.isReady ? "var(--primary)" : "var(--muted)", color: "var(--primary-foreground)", fontWeight: 700 }}
        >
          <Send size={15} style={{ marginRight: "6px" }} />
          코웨이 본사 접수 완료 (submitted-to-hq)
        </Button>

        <Button
          onClick={() => setConfirmDialogOpen(true)}
          disabled={confirmHqTransferredMutation.isPending}
          variant="outline"
          style={{ width: "100%", borderColor: "var(--destructive)", color: "var(--destructive)", fontWeight: 700 }}
        >
          <Lock size={14} style={{ marginRight: "6px" }} />
          {t("admin.intake.confirmTransfer")}
        </Button>
        <div className="lead-intake-caption">
          {/* 본사 접수 완료 후 sensitiveDays 일 보관(월간 보고용) 안내 */}
          {t("admin.intake.confirmTransferCaption", { days: sensitiveDays })}
        </div>
      </div>

      <AlertDialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
        <AlertDialogContent style={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--foreground)" }}>
          <AlertDialogHeader>
            <AlertDialogTitle style={{ color: "var(--foreground)" }}>
              {t("admin.intake.dialogTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription style={{ color: "var(--muted-foreground)", fontSize: "12px", lineHeight: "1.5" }}>
              {t("admin.intake.dialogDescription", { days: sensitiveDays })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel style={{ background: "var(--muted)", color: "var(--foreground)", borderColor: "var(--border)" }}>
              {t("admin.intake.dialogCancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { setConfirmDialogOpen(false); confirmHqTransferredMutation.mutate({ consultationId }); }}
              style={{ backgroundColor: "var(--destructive)", color: "var(--destructive-foreground)", fontWeight: 700 }}
            >
              {t("admin.intake.dialogConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="lead-intake-stages">
        {(["hq-review", "contract-sent", "install-scheduled", "installed"] as const).map((st) => (
          <Button key={st} size="sm" variant="outline" onClick={() => updateStageMutation.mutate({ consultationId, stage: st })} disabled={updateStageMutation.isPending} style={{ fontSize: "11px", height: "28px" }}>{st}</Button>
        ))}
      </div>
    </div>
  );
}
