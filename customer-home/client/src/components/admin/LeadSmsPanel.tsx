import React, { useState, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { nextKeyAfter } from "@/lib/smsSendKey";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";

interface LeadSmsPanelProps { consultationId: string; }

export function LeadSmsPanel({ consultationId }: LeadSmsPanelProps) {
  const [selectedTemplateKey, setSelectedTemplateKey] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);
  const keyRef = useRef<string | null>(null);

  const templatesQuery = trpc.smsSend.templates.useQuery(undefined, { retry: false });
  const isEnabled = templatesQuery.data?.enabled !== false;
  const previewQuery = trpc.smsSend.preview.useQuery(
    { consultationId, templateKey: selectedTemplateKey },
    { enabled: isEnabled && !!selectedTemplateKey, retry: false }
  );

  const sendMutation = trpc.smsSend.send.useMutation({
    onSuccess: (res) => {
      const action = nextKeyAfter({ kind: "result", status: res.status });
      if (action === "clear") keyRef.current = null;
      if (res.status === "sent") {
        if (res.testMode) {
          toast.success(ADMIN_STATE_TEXT.smsSentTestModeToast);
        } else {
          toast.success(ADMIN_STATE_TEXT.smsSentToast);
        }
      } else if (res.status === "failed") toast.error(ADMIN_STATE_TEXT.smsFailedToast);
      else if (res.status === "sending") toast.info(ADMIN_STATE_TEXT.smsSendingToast);
      else if (res.status === "unknown") toast.warning(ADMIN_STATE_TEXT.smsUnknownToast);
    },
    onError: (err) => {
      const action = nextKeyAfter({ kind: "error", code: err.data?.code });
      if (action === "clear") keyRef.current = null;
      toast.error(err.message || ADMIN_STATE_TEXT.smsFailedToast);
    },
  });

  if (templatesQuery.isError || templatesQuery.data?.enabled === false) {
    const errMsg = templatesQuery.isError
      ? templatesQuery.error.message
      : (templatesQuery.data?.message || "");
    return (
      <div style={{ margin: "12px 0" }}>
        <button disabled style={{ padding: "6px 12px", borderRadius: "6px", fontSize: "12px", fontWeight: 600, background: "var(--admin-card-border, #e5e7eb)", color: "var(--admin-text-muted, #6b7280)", border: "1px solid var(--admin-card-border, #e5e7eb)", opacity: 0.7, cursor: "not-allowed" }}>
          {errMsg}
        </button>
      </div>
    );
  }

  const handleSendConfirm = () => {
    setShowConfirm(false);
    const idempotencyKey = keyRef.current ?? (keyRef.current = crypto.randomUUID());
    sendMutation.mutate({ consultationId, templateKey: selectedTemplateKey, idempotencyKey });
  };

  const preview = previewQuery.data;
  const canSend = !!preview && preview.allowed && !sendMutation.isPending;

  return (
    <div style={{ margin: "12px 0", padding: "12px", borderRadius: "8px", border: "1px solid var(--admin-card-border, #e5e7eb)", background: "var(--admin-card, #ffffff)" }}>
      <h4 style={{ fontSize: "12px", fontWeight: 700, color: "var(--admin-text-main, #1c2a22)", marginBottom: "8px" }}>{ADMIN_STATE_TEXT.smsPanelTitle}</h4>
      <select value={selectedTemplateKey} onChange={(e) => setSelectedTemplateKey(e.target.value)} style={{ width: "100%", padding: "6px 8px", borderRadius: "6px", border: "1px solid var(--admin-card-border, #e5e7eb)", fontSize: "12px", background: "var(--admin-card, #ffffff)", color: "var(--admin-text-main, #1c2a22)", marginBottom: "8px" }}>
        <option value="">{ADMIN_STATE_TEXT.smsSelectPlaceholder}</option>
        {templatesQuery.data?.templates?.map((tpl) => (<option key={tpl.key} value={tpl.key}>{tpl.label}{tpl.kind === "ad" ? ADMIN_STATE_TEXT.smsAdTag : ""}</option>))}
      </select>

      {preview && (
        <div style={{ fontSize: "12px", marginBottom: "8px" }}>
          <div style={{ padding: "8px", borderRadius: "4px", background: "var(--admin-bg, #f9fafb)", border: "1px solid var(--admin-card-border, #e5e7eb)", whiteSpace: "pre-wrap", marginBottom: "6px", color: "var(--admin-text-main, #1c2a22)" }}>{preview.text}</div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--admin-text-muted, #5b6b60)", marginBottom: "4px" }}>
            <span>{ADMIN_STATE_TEXT.smsRecipientLast4Prefix}{preview.last4}</span>
            <span>{ADMIN_STATE_TEXT.smsEstCostPrefix}{preview.cost.type} {preview.cost.won}{ADMIN_STATE_TEXT.smsVatExtra}</span>
          </div>
          {!preview.allowed && preview.reason && (<div style={{ color: "var(--admin-danger, #ef4444)", fontWeight: 600, fontSize: "11px", marginTop: "4px" }}>{preview.reason}</div>)}
        </div>
      )}

      {selectedTemplateKey && (
        <button onClick={() => setShowConfirm(true)} disabled={!canSend} style={{ width: "100%", padding: "6px 12px", borderRadius: "6px", fontSize: "12px", fontWeight: 600, background: canSend ? "var(--admin-accent, #10b981)" : "var(--admin-card-border, #e5e7eb)", color: canSend ? "var(--admin-on-accent, #ffffff)" : "var(--admin-text-muted, #6b7280)", border: "none", cursor: canSend ? "pointer" : "not-allowed", opacity: canSend ? 1 : 0.6 }}>
          {ADMIN_STATE_TEXT.smsSendBtn}
        </button>
      )}

      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{ADMIN_STATE_TEXT.smsConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>{ADMIN_STATE_TEXT.smsConfirmBody}</AlertDialogDescription>
          </AlertDialogHeader>
          {preview && (
            <div style={{ fontSize: "12px", margin: "12px 0" }}>
              <div style={{ padding: "8px", borderRadius: "4px", background: "var(--admin-bg, #f9fafb)", border: "1px solid var(--admin-card-border, #e5e7eb)", whiteSpace: "pre-wrap", marginBottom: "8px" }}>{preview.text}</div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--admin-text-muted, #5b6b60)" }}>
                <span>{ADMIN_STATE_TEXT.smsRecipientLast4Prefix}{preview.last4}</span>
                <span>{ADMIN_STATE_TEXT.smsEstCostPrefix}{preview.cost.type} {preview.cost.won}{ADMIN_STATE_TEXT.smsVatExtra}</span>
              </div>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setShowConfirm(false)}>{ADMIN_STATE_TEXT.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={handleSendConfirm}>{ADMIN_STATE_TEXT.confirm}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
