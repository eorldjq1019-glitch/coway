import React from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

interface Props {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  isDanger?: boolean;
  isPending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function AdminUserPurgeConfirmModal({ isOpen, title, description, confirmLabel, isDanger = true, isPending, onClose, onConfirm }: Props) {
  if (!isOpen) return null;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }} onClick={onClose}>
      <div style={{ background: "var(--admin-card, #1e293b)", border: "1px solid var(--admin-border, #334155)", borderRadius: "12px", maxWidth: "420px", width: "100%", padding: "20px", color: "var(--admin-text-main, #f8fafc)" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px", color: isDanger ? "var(--admin-danger, #ef4444)" : "var(--admin-accent-text, #38bdf8)" }}>
          <AlertTriangle size={20} />
          <h3 style={{ fontSize: "16px", fontWeight: 700, margin: 0 }}>{title}</h3>
        </div>
        <p style={{ fontSize: "13px", color: "var(--admin-text-muted, #94a3b8)", marginBottom: "16px", lineHeight: 1.5 }}>
          {description}
        </p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={isPending}>취소</Button>
          <Button
            size="sm"
            className={isDanger ? "btn-action-danger" : "btn-approve-primary"}
            disabled={isPending}
            onClick={onConfirm}
          >
            {isPending ? "처리 중..." : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}