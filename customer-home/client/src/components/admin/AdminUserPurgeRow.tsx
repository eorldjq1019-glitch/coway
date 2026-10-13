import React, { useState } from "react";
import { UserCheck, UserX, RotateCcw, Edit2, Check, X, ShieldCheck, Trash2, GitMerge } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MfaRecoveryPanel } from "@/components/admin/MfaRecoveryPanel";
import { fmtKst } from "@/lib/adminDate";
import { canEditUserName } from "@/lib/adminUserPerms";
import { canChangeUserRole } from "@/lib/adminUiPerms";
import { STAFF_TEXT } from "@/lib/staffText";
import type { PublicUser } from "@/../../server/db/admin.users";

const ROLE_LABELS: Record<string, string> = {
  super_admin: "개발자", president: "대표(사장님)",
  branch_manager: "지점장", manager: "팀장", agent: "상담원", pending: "승인 대기",
  rejected: "가입 거절", revoked: "권한 회수", resigned: "퇴사",
};

interface Props {
  user: PublicUser;
  currentUserRole?: string;
  currentUserId?: string;
  currentUserBranchId?: string | null;
  isPending: boolean;
  onUpdateName: (openId: string, name: string) => void;
  onSetRole: (openId: string, role: string) => void;
  onRequestConfirm: (action: "reject" | "revoke" | "resign", user: PublicUser) => void;
  onOpenPurge: (user: PublicUser) => void;
  onOpenMerge: (user: PublicUser) => void;
  onRefresh: () => void;
}

export function AdminUserPurgeRow({
  user, currentUserRole, currentUserId, currentUserBranchId, isPending,
  onUpdateName, onSetRole, onRequestConfirm, onOpenPurge, onOpenMerge, onRefresh,
}: Props) {
  const uid = user.openId || user.id;
  const isDev = currentUserRole === "super_admin";
  const isPresidentUser = user.role === "president";
  const [editing, setEditing] = useState(false);
  const [nameVal, setNameVal] = useState(user.name || "");
  const [chosenRole, setChosenRole] = useState<string>(
    user.role === "pending" ? (user.requestedRole || "agent") : user.role
  );
  const canChangeRole = canChangeUserRole(
    currentUserRole,
    currentUserId,
    currentUserBranchId,
    user.role,
    uid,
    user.branchId
  );

  return (
    <div className="admin-user-card" key={uid} style={{ flexWrap: "wrap", minWidth: 0, maxWidth: "100%" }}>
      <div className="admin-user-info" style={{ minWidth: 0, maxWidth: "100%" }}>
        <div className="admin-user-main">
          {editing ? (
            <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
              <Input
                size={1} value={nameVal} onChange={(e) => setNameVal(e.target.value)}
                style={{ height: "26px", fontSize: "12px", width: "120px", background: "var(--admin-card)" }}
              />
              <Button size="sm" onClick={() => { onUpdateName(uid, nameVal); setEditing(false); }} disabled={isPending || !nameVal.trim()} className="btn-approve-primary" style={{ height: "26px", padding: "0 6px" }}><Check size={12} /></Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)} style={{ height: "26px", padding: "0 6px" }}><X size={12} /></Button>
            </div>
          ) : (
            <div className="admin-user-name">
              <span>{user.name || user.email || "미입력"}</span>
              {canEditUserName(currentUserRole, currentUserId, user.role, uid) && (
                <button type="button" onClick={() => { setEditing(true); setNameVal(user.name || ""); }} style={{ border: "none", background: "none", cursor: "pointer", color: "var(--admin-accent-text)", padding: "2px" }} title="이름 수정"><Edit2 size={13} /></button>
              )}
            </div>
          )}
          <span className={`admin-role-badge role-${user.role}`}>{ROLE_LABELS[user.role] || user.role}</span>
          {user.isPurged && <span className="admin-role-badge role-purged">{STAFF_TEXT.purged}</span>}
          {user.requestedRole && user.role === "pending" && (
            <span className="admin-requested-role-badge">희망: {ROLE_LABELS[user.requestedRole] || user.requestedRole}</span>
          )}
        </div>
        <div className="admin-user-meta">
          <span>이메일: {user.email || "미제공"}</span>
          {user.phone && <span>연락처: {user.phone}</span>}
          {user.duplicateEmail && <span style={{ color: "var(--admin-danger-text)", fontWeight: 700 }}>⚠️ 중복 이메일</span>}
          <span>가입일: {fmtKst(user.createdAt, { year: "numeric", month: "2-digit", day: "2-digit" })}</span>
          {user.lastSignedIn && <span>최근접속: {fmtKst(user.lastSignedIn, { year: "numeric", month: "2-digit", day: "2-digit" })}</span>}
        </div>
      </div>

      <div className="admin-user-actions" style={{ flexWrap: "wrap", gap: "6px" }}>
        {user.role === "pending" && canChangeRole && (
          <>
            <select className="admin-role-select" value={chosenRole} onChange={(e) => setChosenRole(e.target.value)}>
              <option value="agent">상담원</option><option value="manager">팀장</option><option value="branch_manager">지점장</option>{isDev && <option value="president">대표(사장님)</option>}
            </select>
            <Button size="sm" className="btn-approve-primary" disabled={isPending} onClick={() => onSetRole(uid, chosenRole)}><UserCheck size={13} className="mr-1" /> 승인</Button>
            <Button size="sm" className="btn-action-danger" disabled={isPending} onClick={() => onRequestConfirm("reject", user)}><UserX size={13} className="mr-1" /> 가입 거절</Button>
          </>
        )}

        {user.role !== "pending" && user.role !== "rejected" && user.role !== "revoked" && user.role !== "resigned" && (
          <>
            {canChangeRole && (
              <>
                <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
                  <select className="admin-role-select" value={chosenRole} onChange={(e) => setChosenRole(e.target.value)}>
                    <option value="agent">상담원</option><option value="manager">팀장</option><option value="branch_manager">지점장</option>{isDev && <option value="president">대표(사장님)</option>}
                  </select>
                  {chosenRole !== user.role && (
                    <Button size="sm" className="btn-approve-primary" disabled={isPending} onClick={() => onSetRole(uid, chosenRole)} style={{ height: "26px", fontSize: "11px" }}>적용</Button>
                  )}
                </div>
                <Button size="sm" className="btn-action-danger" disabled={isPending} onClick={() => onRequestConfirm("revoke", user)}>권한 회수</Button>
                <Button size="sm" className="btn-action-outline" disabled={isPending} onClick={() => onRequestConfirm("resign", user)}>퇴사</Button>
              </>
            )}
            {isPresidentUser && (
              <span style={{ fontSize: "11px", color: "var(--admin-accent-text)", fontWeight: 700, padding: "0 6px" }}>👑 총괄대표</span>
            )}
          </>
        )}

        {(user.role === "rejected" || user.role === "revoked" || user.role === "resigned") && canChangeRole && !user.isPurged && (
          <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
            <select className="admin-role-select" value={chosenRole} onChange={(e) => setChosenRole(e.target.value)}>
              <option value="agent">상담원으로</option><option value="manager">팀장으로</option><option value="branch_manager">지점장으로</option>{isDev && <option value="president">대표(사장님)으로</option>}
            </select>
            <Button size="sm" className="btn-action-outline" disabled={isPending} onClick={() => onSetRole(uid, chosenRole)}><RotateCcw size={13} className="mr-1" /> 복구 승인</Button>
          </div>
        )}

        {user.duplicateEmail && (
          <Button size="sm" variant="outline" style={{ height: "26px", fontSize: "11px", borderColor: "var(--admin-accent-text)", color: "var(--admin-accent-text)" }} disabled={isPending} onClick={() => onOpenMerge(user)}>
            <GitMerge size={12} className="mr-1" /> 중복 병합
          </Button>
        )}

        {!user.isPurged && (
          <Button size="sm" variant="ghost" style={{ height: "26px", fontSize: "11px", color: "var(--admin-danger-text)" }} disabled={isPending} onClick={() => onOpenPurge(user)}>
            <Trash2 size={12} className="mr-1" /> 삭제
          </Button>
        )}

        <MfaRecoveryPanel variant="row" currentUserRole={currentUserRole} currentUserId={currentUserId} targetUser={user} onResetSuccess={onRefresh} />
      </div>
    </div>
  );
}