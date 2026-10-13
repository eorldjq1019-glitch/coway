import React, { useState, useRef, useEffect } from "react";
import { Copy, Check, Lock, Send, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { formatHqTabSeparated } from "@shared/intakeRules";
import { buildHqIntakeCopy } from "@/lib/hqIntakeCopy";
import { useI18n } from "@/lib/i18n/useI18n";
import { usePiiVisibilityGuard } from "./usePiiVisibilityGuard";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from "@/components/ui/alert-dialog";
import "./LeadIntakePanel.css";
import { HQ_STAGE_LABELS } from "./leadIntakeStageLabels.js";
import { ConfirmActionDialog } from "./ConfirmActionDialog";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";

interface LeadIntakePanelProps { consultationId: string; onStatusChanged?: () => void; }

export function LeadIntakePanel({ consultationId, onStatusChanged }: LeadIntakePanelProps) {
  const { t } = useI18n(), utils = trpc.useUtils();
  const { data: packet, isLoading } = trpc.intake.getPacketByConsultationId.useQuery({ consultationId });
  const retentionQuery = trpc.intake?.getSensitiveRetentionDays?.useQuery ? trpc.intake.getSensitiveRetentionDays.useQuery() : ({ data: { days: 60 } } as any);
  const sensitiveDays = retentionQuery.data?.days ?? 60;
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [allCopied, setAllCopied] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const [revealedAccount, setRevealedAccount] = useState<string | null>(null);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [rawCopyOpen, setRawCopyOpen] = useState(false);

  const isHoldingRef = useRef(false);
  const cacheRef = useRef<{ text: string; expiresAt: number } | null>(null);
  const holdTimerRef = useRef<NodeJS.Timeout | null>(null);
  const cacheTimerRef = useRef<NodeJS.Timeout | null>(null);

  const stopReveal = () => {
    isHoldingRef.current = false;
    setIsHolding(false);
    setRevealedAccount(null);
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const { isBlurred, unblur, overlayText } = usePiiVisibilityGuard({ onHidden: stopReveal });

  const revealMutation = trpc.intake.revealSensitive.useMutation({
    onSuccess: (data) => {
      cacheRef.current = { text: data.plainText, expiresAt: Date.now() + 10000 };
      if (cacheTimerRef.current) clearTimeout(cacheTimerRef.current);
      cacheTimerRef.current = setTimeout(() => { cacheRef.current = null; }, 10000);
      if (isHoldingRef.current) {
        setRevealedAccount(data.plainText);
      }
    },
    onError: (err) => { stopReveal(); toast.error(err.message || "복호화 실패"); },
  });

  const startReveal = async () => {
    isHoldingRef.current = true;
    setIsHolding(true);
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    holdTimerRef.current = setTimeout(stopReveal, 10000);

    const now = Date.now();
    if (cacheRef.current && cacheRef.current.expiresAt > now) {
      if (isHoldingRef.current) {
        setRevealedAccount(cacheRef.current.text);
      }
    } else {
      try {
        await revealMutation.mutateAsync({ consultationId });
      } catch {
        stopReveal();
      }
    }
  };

  useEffect(() => () => {
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    if (cacheTimerRef.current) clearTimeout(cacheTimerRef.current);
  }, []);

  const logCopyMutation = trpc.intake?.logSensitiveCopy?.useMutation ? trpc.intake.logSensitiveCopy.useMutation() : ({ mutate: () => {} } as any);
  const submitHqMutation = trpc.intake.submitToHq.useMutation({
    onSuccess: () => { toast.success("코웨이 본사 전산 접수가 완료되었습니다."); utils.intake.getPacketByConsultationId.invalidate({ consultationId }); onStatusChanged?.(); },
    onError: (err) => toast.error(err.message || "본사 접수 실패"),
  });
  const confirmHqTransferredMutation = trpc.intake.confirmHqTransferred.useMutation({
    onSuccess: () => { toast.success(t("admin.intake.transferredToast")); utils.intake.getPacketByConsultationId.invalidate({ consultationId }); onStatusChanged?.(); },
    onError: (err) => toast.error(err.message || "이관 확인 실패"),
  });
  const updateStageMutation = trpc.intake.updateHqStage.useMutation({
    onSuccess: (res) => { toast.success(`진행 상태가 [${res.stage}]로 갱신되었습니다.`); onStatusChanged?.(); },
    onError: (err) => toast.error(err.message || "상태 변경 실패"),
  });

  if (isLoading || !packet) return <div style={{ padding: "16px", color: "var(--admin-text-muted)" }}>로딩 중...</div>;

  const handleCopy = (text: string, key: string, isSensitive: boolean) => {
    navigator.clipboard.writeText(isSensitive ? (text ? `****-****-${String(text).slice(-4)}` : "") : text);
    setCopiedKey(key); setTimeout(() => setCopiedKey(null), 1500);
  };
  const handleCopyAll = () => {
    const masked = packet.hqOrderedFields.map((f) => f.field.type === "sensitive" ? { ...f, value: f.value ? `****-****-${String(f.value).slice(-4)}` : "-" } : f);
    navigator.clipboard.writeText(formatHqTabSeparated(masked)); setAllCopied(true);
    toast.success("본사 전산 입력 순서(탭 구분)로 전체 복사되었습니다."); setTimeout(() => setAllCopied(false), 2000);
  };
  const handleCopyHqFormatted = async () => {
    let plain = revealedAccount || cacheRef.current?.text;
    if (!plain) {
      try { const res = await revealMutation.mutateAsync({ consultationId }); plain = res.plainText; } catch {}
    }
    const fields = packet.hqOrderedFields.map((item) => item.field.type === "sensitive" && plain ? { ...item, value: plain } : item);
    navigator.clipboard.writeText(buildHqIntakeCopy(fields, { revealSensitive: true }));
    logCopyMutation.mutate({ consultationId });
    toast.success(t("admin.intake.copyHqFormattedSuccess", { defaultValue: "Copied in HQ format" }));
  };

  return (
    <div className="lead-intake-container" data-pii="true">
      {isBlurred && (<div className="pii-guard-overlay" onClick={unblur} role="button" tabIndex={0}><span className="pii-guard-overlay-badge">{overlayText}</span></div>)}
      <div className={`lead-intake-status-header ${packet.isReady ? "" : "is-pending"}`}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {packet.isReady ? <CheckCircle2 size={18} color="var(--admin-success)" /> : <AlertCircle size={18} color="var(--admin-danger)" />}
          <div>
            <span className="lead-intake-status-title">{packet.isReady ? "본사 접수 가능 (완결됨)" : `보완 필요 (${packet.missingKeys.length}건)`}</span>
          </div>
        </div>
        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
          <Button size="sm" onClick={() => setRawCopyOpen(true)} variant="secondary" style={{ display: "flex", gap: "4px", fontSize: "12px" }}>
            <Copy size={14} /><span>홈페이지 양식용 복사</span>
          </Button>
          <Button size="sm" onClick={handleCopyAll} variant="outline" style={{ display: "flex", gap: "4px", fontSize: "12px" }}>
            {allCopied ? <Check size={14} /> : <Copy size={14} />}<span>엑셀/표 붙여넣기용 복사</span>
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
                {isSensitive && value && (
                  <Button data-testid="pii-hold-reveal-btn" size="sm" variant={isHolding ? "default" : "ghost"} onPointerDown={startReveal} onPointerUp={stopReveal} onPointerLeave={stopReveal} onPointerCancel={stopReveal} onBlur={stopReveal} onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !isHolding) { e.preventDefault(); startReveal(); } }} onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); stopReveal(); } }} style={{ height: "26px", padding: "0 8px", fontSize: "11px" }}>
                    <Lock size={12} style={{ marginRight: "2px" }} />{isHolding ? t("pii.holdingButton", { defaultValue: "Holding" }) : t("pii.holdButton", { defaultValue: "Hold to reveal" })}
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => handleCopy(String(value || ""), field.key, isSensitive)} style={{ height: "26px", padding: "0 8px", fontSize: "11px" }}>
                  {copiedKey === field.key ? <Check size={12} color="var(--admin-accent-text)" /> : <Copy size={12} />}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="lead-intake-actions">
        <Button onClick={() => submitHqMutation.mutate({ consultationId })} disabled={!packet.isReady || submitHqMutation.isPending} style={{ width: "100%", backgroundColor: packet.isReady ? "var(--admin-accent)" : "var(--admin-bg)", color: packet.isReady ? "var(--admin-on-accent)" : "var(--admin-text-muted)", fontWeight: 700 }}>
          <Send size={15} style={{ marginRight: "6px" }} />코웨이 본사 접수 완료
        </Button>
        <Button onClick={() => setConfirmDialogOpen(true)} disabled={confirmHqTransferredMutation.isPending} variant="outline" style={{ width: "100%", borderColor: "var(--admin-danger)", color: "var(--admin-danger-text)", fontWeight: 700 }}>
          <Lock size={14} style={{ marginRight: "6px" }} />{t("admin.intake.confirmTransfer")}
        </Button>
        <div className="lead-intake-caption">{t("admin.intake.confirmTransferCaption", { days: sensitiveDays })}</div>
      </div>

      <AlertDialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
        <AlertDialogContent style={{ background: "var(--admin-card)", borderColor: "var(--admin-card-border)", color: "var(--admin-text-main)" }}>
          <AlertDialogHeader>
            <AlertDialogTitle style={{ color: "var(--admin-text-main)" }}>{t("admin.intake.dialogTitle")}</AlertDialogTitle>
            <AlertDialogDescription style={{ color: "var(--admin-text-muted)", fontSize: "12px", lineHeight: "1.5" }}>{t("admin.intake.dialogDescription", { days: sensitiveDays })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel style={{ background: "var(--admin-bg)", color: "var(--admin-text-main)", borderColor: "var(--admin-card-border)" }}>{t("admin.intake.dialogCancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setConfirmDialogOpen(false); confirmHqTransferredMutation.mutate({ consultationId }); }} style={{ backgroundColor: "var(--admin-danger)", color: "var(--admin-card)", fontWeight: 700 }}>{t("admin.intake.dialogConfirm")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ConfirmActionDialog open={rawCopyOpen} onOpenChange={setRawCopyOpen} {...CONFIRM_TEXT.hqCopyRaw} cancelLabel={CONFIRM_TEXT.cancel} onConfirm={() => { setRawCopyOpen(false); handleCopyHqFormatted(); }} />
      <div className="lead-intake-stages">
        {(["hq-review", "contract-sent", "install-scheduled", "installed"] as const).map((st) => (
          <Button key={st} size="sm" variant="outline" onClick={() => updateStageMutation.mutate({ consultationId, stage: st })} disabled={updateStageMutation.isPending} style={{ fontSize: "11px", height: "28px" }}>{HQ_STAGE_LABELS[st] || st}</Button>
        ))}
      </div>
    </div>
  );
}
