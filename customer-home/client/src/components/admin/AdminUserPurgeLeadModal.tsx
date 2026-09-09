import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ShieldAlert } from "lucide-react";

interface Props {
  consultationId: string;
  customerName: string;
  isOpen: boolean;
  isPending: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

export function AdminUserPurgeLeadModal({ consultationId: _id, customerName, isOpen, isPending, onClose, onConfirm }: Props) {
  const [reason, setReason] = useState("");
  if (!isOpen) return null;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }} onClick={onClose}>
      <div style={{ background: "var(--card, #1e293b)", border: "1px solid var(--border, #334155)", borderRadius: "12px", maxWidth: "420px", width: "100%", padding: "20px", color: "var(--foreground, #f8fafc)" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px", color: "var(--destructive, #ef4444)" }}>
          <ShieldAlert size={20} />
          <h3 style={{ fontSize: "16px", fontWeight: 700, margin: 0 }}>고객 개인정보 즉시 파기</h3>
        </div>
        <p style={{ fontSize: "12px", color: "var(--muted-foreground, #94a3b8)", marginBottom: "14px", lineHeight: 1.5 }}>
          [{customerName}] 고객의 이름, 연락처 등 식별 정보를 완전히 파기(마스킹)합니다. 법정 보관 의무 및 WORM 감사로그에 사유가 기록됩니다.
        </p>
        <Input
          placeholder="파기 사유 입력 (예: 고객 본인 삭제 요청)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          disabled={isPending}
          style={{ marginBottom: "16px", fontSize: "13px" }}
        />
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={isPending}>취소</Button>
          <Button
            size="sm"
            variant="destructive"
            disabled={reason.trim().length < 2 || isPending}
            onClick={() => onConfirm(reason.trim())}
          >
            {isPending ? "파기 처리 중..." : "파기 확정"}
          </Button>
        </div>
      </div>
    </div>
  );
}