import React from "react";
import { Button } from "@/components/ui/button";
import { ShieldAlert, Trash2, AlertTriangle, CheckCircle2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { STAFF_TEXT } from "@/lib/staffText";
import type { PublicUser } from "@/../../server/db/admin.users";

interface Props {
  user: PublicUser;
  isOpen: boolean;
  currentUserRole?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function AdminUserPurgeModal({ user, isOpen, currentUserRole: _role, onClose, onSuccess }: Props) {
  const previewQuery = trpc.admin.previewPurgeUser.useQuery(
    { openId: user.openId || user.id },
    { enabled: isOpen }
  );

  const purgeMut = trpc.admin.purgeUser.useMutation({
    onSuccess: (res) => {
      toast.success(res.mode === "hard_delete" ? "계정이 완전히 삭제되었습니다." : "개인정보가 익명화되고 퇴사 처리되었습니다.");
      onSuccess();
      onClose();
    },
    onError: (err) => toast.error(err.message || "계정 삭제 실패."),
  });

  if (!isOpen) return null;

  const preview = previewQuery.data;
  const isBlocked = preview?.mode === "blocked";
  const isAnonymize = preview?.mode === "anonymize";
  const isHardDelete = preview?.mode === "hard_delete";

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }} onClick={onClose}>
      <div style={{ background: "var(--admin-card, #1e293b)", border: "1px solid var(--admin-border, #334155)", borderRadius: "12px", maxWidth: "440px", width: "100%", padding: "20px", color: "var(--admin-text-main, #f8fafc)" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px", color: isBlocked ? "var(--admin-danger, #ef4444)" : "#f59e0b" }}>
          {isBlocked ? <AlertTriangle size={20} /> : <Trash2 size={20} />}
          <h3 style={{ fontSize: "16px", fontWeight: 700, margin: 0 }}>계정 파기 / 삭제 확인</h3>
        </div>

        <div style={{ background: "rgba(0,0,0,0.2)", borderRadius: "8px", padding: "12px", marginBottom: "14px", fontSize: "12px" }}>
          <div><strong>대상 계정:</strong> {user.name || "이름 미입력"} ({user.email || "이메일 없음"})</div>
          <div><strong>현재 권한:</strong> {user.role}</div>
        </div>

        {previewQuery.isLoading ? (
          <p style={{ fontSize: "13px", color: "var(--admin-text-muted, #94a3b8)", margin: "16px 0" }}>계정 삭제 정책 및 활동 이력을 확인하고 있습니다...</p>
        ) : preview ? (
          <div style={{ marginBottom: "16px", fontSize: "13px", lineHeight: 1.5 }}>
            {isBlocked && (
              <div style={{ color: "var(--admin-danger, #ef4444)", display: "flex", alignItems: "flex-start", gap: "6px" }}>
                <ShieldAlert size={16} className="shrink-0 mt-0.5" />
                <span><strong>삭제 불가:</strong> {preview.reason}</span>
              </div>
            )}
            {isAnonymize && (
              <div style={{ color: "#38bdf8" }}>
                <p>⚠️ 상담 이력 <strong>{preview.activityCount}건</strong>이 확인되었습니다.</p>
                <p style={{ marginTop: "4px", color: "var(--admin-text-muted, #94a3b8)", fontSize: "12px" }}>
                  {STAFF_TEXT.anonymizeNote}
                </p>
              </div>
            )}
            {isHardDelete && (
              <div style={{ color: "var(--admin-text-main, #f8fafc)" }}>
                <p>활동 이력(상담·감사로그)이 없는 계정입니다.</p>
                <p style={{ marginTop: "4px", color: "var(--admin-danger, #ef4444)", fontWeight: 600 }}>
                  확인 시 계정 문서가 <strong>완전히 삭제</strong>됩니다.
                </p>
              </div>
            )}
          </div>
        ) : null}

        {previewQuery.isError && (
          <p style={{ fontSize: "11px", color: "var(--admin-danger-text)", margin: "8px 0 0", textAlign: "right" }}>{ADMIN_STATE_TEXT.loadFailTitle}</p>
        )}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "16px" }}>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={purgeMut.isPending}>취소</Button>
          <Button
            size="sm"
            className="btn-action-danger"
            disabled={previewQuery.isLoading || isBlocked || purgeMut.isPending || previewQuery.isError || !preview}
            onClick={() => purgeMut.mutate({ openId: user.openId || user.id })}
          >
            {purgeMut.isPending ? "처리 중..." : isAnonymize ? "개인정보 익명화 처리" : "영구 삭제 확정"}
          </Button>
        </div>
      </div>
    </div>
  );
}