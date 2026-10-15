import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { GitMerge, ArrowRight } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { fmtKst } from "@/lib/adminDate";
import type { PublicUser } from "@/../../server/db/admin.users";

interface Props {
  user: PublicUser;
  allUsers: PublicUser[];
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function AdminUserPurgeMergeModal({ user, allUsers, isOpen, onClose, onSuccess }: Props) {
  const normEmail = user.email?.trim().toLowerCase();
  const duplicates = allUsers.filter((u) => u.email?.trim().toLowerCase() === normEmail);

  const defaultKeep = duplicates.find((u) => u.id === u.openId) || duplicates.find((u) => u.id === user.id) || duplicates[0];
  const [keepDocId, setKeepDocId] = useState<string>(defaultKeep?.id || user.id);

  const getDropCandidates = (kId: string) => duplicates.filter((u) => u.id !== kId && u.id !== u.openId);
  const initialCandidates = getDropCandidates(keepDocId);
  const fallbackCandidates = duplicates.filter((u) => u.id !== keepDocId);
  const activeCandidates = initialCandidates.length > 0 ? initialCandidates : fallbackCandidates;
  const [dropDocId, setDropDocId] = useState<string>(activeCandidates[0]?.id || "");

  const mergeMut = trpc.admin.mergeDuplicateUsers.useMutation({
    onSuccess: () => {
      toast.success("중복 계정이 성공적으로 병합되었습니다.");
      onSuccess();
      onClose();
    },
    onError: (err) => toast.error(err.message || "계정 병합 실패."),
  });

  if (!isOpen) return null;

  const keepUser = duplicates.find((u) => u.id === keepDocId);
  const dropUser = duplicates.find((u) => u.id === dropDocId);
  const isSameAccount = Boolean(keepUser && dropUser && keepUser.openId === dropUser.openId);

  const formatOption = (u: PublicUser) =>
    `${u.name || "이름없음"} | ${u.role} | ${u.id.slice(0, 10)} | ${fmtKst(u.createdAt, { year: "numeric", month: "2-digit", day: "2-digit" })}`;

  const handleKeepChange = (newKeepId: string) => {
    setKeepDocId(newKeepId);
    const cands = getDropCandidates(newKeepId);
    const fallbacks = duplicates.filter((u) => u.id !== newKeepId);
    const nextCands = cands.length > 0 ? cands : fallbacks;
    if (nextCands.length > 0) setDropDocId(nextCands[0].id);
  };

  const handleConfirm = () => {
    if (!keepUser || !dropUser) return;
    if (isSameAccount) {
      mergeMut.mutate({ keepOpenId: keepUser.openId, dropOpenId: dropUser.openId, dropDocId: dropUser.id });
    } else {
      mergeMut.mutate({ keepOpenId: keepUser.openId, dropOpenId: dropUser.openId });
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }} onClick={onClose}>
      <div style={{ background: "var(--admin-card, #1e293b)", border: "1px solid var(--admin-border, #334155)", borderRadius: "12px", maxWidth: "480px", width: "100%", padding: "20px", color: "var(--admin-text-main, #f8fafc)" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px", color: "var(--admin-accent-text, #38bdf8)" }}>
          <GitMerge size={20} />
          <h3 style={{ fontSize: "16px", fontWeight: 700, margin: 0 }}>중복 이메일 계정 병합</h3>
        </div>

        <p style={{ fontSize: "12px", color: "var(--admin-text-muted, #94a3b8)", marginBottom: "14px", lineHeight: 1.5 }}>
          동일한 이메일(<strong>{user.email}</strong>)로 생성된 계정 <strong>{duplicates.length}개</strong>가 감지되었습니다.
          남길 계정을 선택하면, 삭제될 계정의 담당 상담 건이 유지 계정으로 이전되고 삭제 계정은 안전하게 제거됩니다.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "16px" }}>
          <div>
            <label style={{ fontSize: "12px", fontWeight: 700, color: "var(--admin-accent-text)", display: "block", marginBottom: "4px" }}>
              ✅ 유지할 계정 (Keep)
            </label>
            <select
              style={{ width: "100%", padding: "6px 8px", borderRadius: "6px", border: "1px solid var(--admin-border, #334155)", background: "var(--admin-card-inner, #0f172a)", color: "var(--admin-text-main, #f8fafc)", fontSize: "12px" }}
              value={keepDocId}
              onChange={(e) => handleKeepChange(e.target.value)}
            >
              {duplicates.map((u) => (
                <option key={u.id} value={u.id}>
                  {formatOption(u)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: "12px", fontWeight: 700, color: "var(--admin-danger, #ef4444)", display: "block", marginBottom: "4px" }}>
              🗑️ 삭제·병합될 계정 (Drop)
            </label>
            <select
              style={{ width: "100%", padding: "6px 8px", borderRadius: "6px", border: "1px solid var(--admin-border, #334155)", background: "var(--admin-card-inner, #0f172a)", color: "var(--admin-text-main, #f8fafc)", fontSize: "12px" }}
              value={dropDocId}
              onChange={(e) => setDropDocId(e.target.value)}
            >
              {activeCandidates.map((u) => (
                <option key={u.id} value={u.id}>
                  {formatOption(u)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {isSameAccount ? (
          <div style={{ background: "rgba(56, 189, 248, 0.1)", border: "1px solid rgba(56, 189, 248, 0.3)", padding: "10px", borderRadius: "6px", fontSize: "11px", marginBottom: "16px", lineHeight: 1.4, color: "var(--admin-accent-text, #38bdf8)" }}>
            같은 로그인 계정의 중복 문서입니다. 로그인·상담 배정은 그대로 두고 중복 문서 1개만 지웁니다.
          </div>
        ) : keepUser && dropUser ? (
          <div style={{ background: "rgba(0,0,0,0.25)", padding: "10px", borderRadius: "6px", fontSize: "11px", marginBottom: "16px", lineHeight: 1.4 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--admin-accent-text, #38bdf8)" }}>
              <span>{dropUser.name || "삭제계정"}</span>
              <ArrowRight size={12} />
              <span>{keepUser.name || "유지계정"}</span>
            </div>
            <p style={{ marginTop: "4px", color: "var(--admin-text-muted, #94a3b8)" }}>
              상담 배정 이관 및 프로필 병합 후 <strong>[{dropUser.openId || dropUser.id}]</strong> 문서는 영구 삭제됩니다.
            </p>
          </div>
        ) : null}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={mergeMut.isPending}>취소</Button>
          <Button
            size="sm"
            className="btn-approve-primary"
            disabled={!keepDocId || !dropDocId || keepDocId === dropDocId || mergeMut.isPending}
            onClick={handleConfirm}
          >
            {mergeMut.isPending ? "병합 처리 중..." : "계정 병합 확정"}
          </Button>
        </div>
      </div>
    </div>
  );
}