import { useState } from "react";
import { ShieldAlert, ShieldCheck, UserCheck, UserX, RotateCcw, ChevronDown, ChevronRight, Clock, Ban, Crown, Edit2, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import AdminShell from "./AdminShell";
import "./AdminUserApproval.css";

const ROLE_LABELS: Record<string, string> = {
  super_admin: "개발자", president: "대표(사장님)",
  branch_manager: "지점장", manager: "팀장", agent: "상담원", pending: "승인 대기",
  rejected: "가입 거절", revoked: "권한 회수", resigned: "퇴사",
};

export default function AdminUserApproval() {
  const utils = trpc.useUtils();
  const meQuery = trpc.admin.me.useQuery();
  const isAuthorized = meQuery.data?.role === "president" || meQuery.data?.role === "super_admin";
  const isDev = meQuery.data?.role === "super_admin";

  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<Record<string, "agent" | "manager" | "branch_manager" | "president">>({});

  const usersQuery = trpc.admin.listUsers.useQuery(undefined, { enabled: isAuthorized });
  const setUserRole = trpc.admin.setUserRole.useMutation({
    onSuccess: () => { utils.admin.listUsers.invalidate(); utils.admin.me.invalidate(); toast.success("사용자 권한이 변경되었습니다."); },
    onError: (err) => toast.error(err.message || "권한 변경 실패."),
  });

  const updateUserName = trpc.admin.updateUserName.useMutation({
    onSuccess: () => { setEditingUserId(null); utils.admin.listUsers.invalidate(); toast.success("직원 이름이 수정되었습니다."); },
    onError: (err) => toast.error(err.message || "이름 수정 실패."),
  });

  const users = usersQuery.data ?? [];
  const pendingUsers = users.filter((u) => u.role === "pending");
  const activeAdmins = users.filter((u) => u.role === "agent" || u.role === "manager" || u.role === "branch_manager" || u.role === "president");
  const rejectedUsers = users.filter((u) => u.role === "rejected" || u.role === "revoked" || u.role === "resigned");

  const [openPending, setOpenPending] = useState(true);
  const [openActive, setOpenActive] = useState(true);
  const [openRejected, setOpenRejected] = useState(false);

  if (meQuery.isLoading) {
    return <AdminShell eyebrow="ADMINISTRATION" title="관리자 승인 센터"><div className="admin-empty-state">권한 정보를 확인하고 있습니다...</div></AdminShell>;
  }
  if (!isAuthorized) {
    return (
      <AdminShell eyebrow="ADMINISTRATION" title="관리자 승인 센터">
        <div className="admin-no-access-card"><ShieldAlert size={32} color="#a3443d" /><h2>대표(사장님)/개발자 전용 화면입니다</h2><p>관리자 계정 승인 및 역할 관리는 대표/개발자 권한이 필요합니다.</p></div>
      </AdminShell>
    );
  }

  const renderNameEditor = (user: any) => {
    const uid = user.openId || user.id;
    if (editingUserId === uid) {
      return (
        <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
          <Input size={1} value={editingName} onChange={(e) => setEditingName(e.target.value)} style={{ height: "26px", fontSize: "12px", width: "120px", background: "var(--admin-card)" }} />
          <Button size="sm" onClick={() => updateUserName.mutate({ openId: user.openId, name: editingName })} disabled={updateUserName.isPending || !editingName.trim()} className="btn-approve-primary" style={{ height: "26px", padding: "0 6px" }}><Check size={12} /></Button>
          <Button size="sm" variant="ghost" onClick={() => setEditingUserId(null)} style={{ height: "26px", padding: "0 6px" }}><X size={12} /></Button>
        </div>
      );
    }
    return (
      <div className="admin-user-name">
        <span>{user.name || user.email || "미입력"}</span>
        <button type="button" onClick={() => { setEditingUserId(uid); setEditingName(user.name || ""); }} style={{ border: "none", background: "none", cursor: "pointer", color: "var(--admin-accent-text)", padding: "2px" }} title="이름 수정"><Edit2 size={13} /></button>
      </div>
    );
  };

  return (
    <AdminShell eyebrow="ADMINISTRATION" title="관리자 승인 센터">
      <div className="admin-approval-page">
        <header className="admin-approval-hero">
          <div><span className="admin-section-label">USER ACCESS CONTROL</span><h1>지점 관리자 승인 & 역할 관리 센터</h1><p>신규 가입한 운영자를 검토하고 직급 및 계정 권한을 체계적으로 관리합니다.</p></div>
          <ShieldCheck size={32} color="#d46f3a" />
        </header>

        {/* 1. Pending */}
        <section className="admin-approval-section">
          <button type="button" className="admin-approval-accordion-head" onClick={() => setOpenPending(!openPending)}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}><Clock size={16} color="#d46f3a" /><h2>신규 가입 승인 대기자 ({pendingUsers.length})</h2>{pendingUsers.length > 0 && <span className="admin-pulse-badge">NEW</span>}</div>
            {openPending ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
          {openPending && (
            <div className="admin-user-list">
              {pendingUsers.map((user) => {
                const uid = user.openId || user.id;
                const defaultRole = (user.requestedRole as "agent" | "manager") || "agent";
                const targetRole = selectedRoles[uid] || defaultRole;
                return (
                  <div className="admin-user-card" key={uid}>
                    <div className="admin-user-info">
                      <div className="admin-user-main">{renderNameEditor(user)}<span className="admin-role-badge role-pending">승인 대기</span>{user.requestedRole && <span className="admin-requested-role-badge">희망: {ROLE_LABELS[user.requestedRole] || user.requestedRole}</span>}</div>
                      <div className="admin-user-meta"><span>이메일: {user.email || "미제공"}</span>{user.phone && <span>연락처: {user.phone}</span>}{user.duplicateEmail && <span style={{ color: "var(--admin-danger)", fontWeight: 700 }}>⚠️ 중복 이메일</span>}<span>가입일: {new Date(user.createdAt).toLocaleDateString("ko-KR")}</span></div>
                    </div>
                    <div className="admin-user-actions">
                      <select className="admin-role-select" value={targetRole} onChange={(e) => setSelectedRoles({ ...selectedRoles, [uid]: e.target.value as any })}>
                        <option value="agent">상담원</option><option value="manager">팀장</option><option value="branch_manager">지점장</option>{isDev && <option value="president">대표(사장님)</option>}
                      </select>
                      <Button size="sm" className="btn-approve-primary" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: targetRole })}><UserCheck size={13} className="mr-1" /> 승인</Button>
                      <Button size="sm" className="btn-action-danger" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "rejected" })}><UserX size={13} className="mr-1" /> 가입 거절</Button>
                    </div>
                  </div>
                );
              })}
              {pendingUsers.length === 0 && <div className="admin-empty-state">대기 중인 신규 가입자가 없습니다.</div>}
            </div>
          )}
        </section>

        {/* 2. Active */}
        <section className="admin-approval-section">
          <button type="button" className="admin-approval-accordion-head" onClick={() => setOpenActive(!openActive)}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}><ShieldCheck size={16} color="#059669" /><h2>활동 중인 관리자 및 상담원 ({activeAdmins.length})</h2></div>
            {openActive ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
          {openActive && (
            <div className="admin-user-list">
              {activeAdmins.map((user) => {
                const uid = user.openId || user.id;
                const isPresidentUser = user.role === "president";
                return (
                  <div className="admin-user-card" key={uid}>
                    <div className="admin-user-info">
                      <div className="admin-user-main">{renderNameEditor(user)}<span className={`admin-role-badge role-${user.role}`}>{ROLE_LABELS[user.role] || user.role}</span></div>
                      <div className="admin-user-meta"><span>이메일: {user.email || "미제공"}</span>{user.phone && <span>연락처: {user.phone}</span>}{user.duplicateEmail && <span style={{ color: "var(--admin-danger)", fontWeight: 700 }}>⚠️ 중복 이메일</span>}<span>최근접속: {user.lastSignedIn ? new Date(user.lastSignedIn).toLocaleDateString("ko-KR") : "없음"}</span></div>
                    </div>
                    <div className="admin-user-actions">
                      {isDev && (
                        <select className="admin-role-select" value={user.role} onChange={(e) => setUserRole.mutate({ openId: user.openId, role: e.target.value as any })}>
                          <option value="agent">상담원</option><option value="manager">팀장</option><option value="branch_manager">지점장</option><option value="president">대표(사장님)</option>
                        </select>
                      )}
                      {!isDev && user.role === "agent" && (
                        <Button size="sm" className="btn-action-outline" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "manager" })}><ShieldCheck size={13} className="mr-1" /> 팀장 승격</Button>
                      )}
                      {!isDev && user.role === "manager" && (
                        <Button size="sm" className="btn-action-outline" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "agent" })}><UserCheck size={13} className="mr-1" /> 상담원 전환</Button>
                      )}
                      {!isPresidentUser ? (
                        <>
                          <Button size="sm" className="btn-action-danger" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "revoked" as any })}>권한 회수</Button>
                          <Button size="sm" className="btn-action-outline" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "resigned" as any })}>퇴사</Button>
                        </>
                      ) : (
                        <span style={{ fontSize: "11px", color: "#a21caf", fontWeight: 700, padding: "0 6px" }}>👑 총괄대표</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. Rejected */}
        {rejectedUsers.length > 0 && (
          <section className="admin-approval-section">
            <button type="button" className="admin-approval-accordion-head" onClick={() => setOpenRejected(!openRejected)}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}><Ban size={16} color="#8c796d" /><h2>거절 / 퇴사자 목록 ({rejectedUsers.length})</h2></div>
              {openRejected ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
            {openRejected && (
              <div className="admin-user-list">
                {rejectedUsers.map((user) => {
                  const uid = user.openId || user.id;
                  const targetRole = selectedRoles[uid] || "agent";
                  return (
                    <div className="admin-user-card" key={uid}>
                      <div className="admin-user-info">
                        <div className="admin-user-main">{renderNameEditor(user)}<span className={`admin-role-badge role-${user.role} role-rejected`}>{ROLE_LABELS[user.role] || user.role}</span></div>
                        <div className="admin-user-meta"><span>이메일: {user.email || "미제공"}</span>{user.phone && <span>연락처: {user.phone}</span>}</div>
                      </div>
                      <div className="admin-user-actions">
                        <select className="admin-role-select" value={targetRole} onChange={(e) => setSelectedRoles({ ...selectedRoles, [uid]: e.target.value as any })}>
                          <option value="agent">상담원으로</option><option value="manager">팀장으로</option><option value="branch_manager">지점장으로</option>{isDev && <option value="president">대표(사장님)으로</option>}
                        </select>
                        <Button size="sm" className="btn-action-outline" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: targetRole })}><RotateCcw size={13} className="mr-1" /> 복구 승인</Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </AdminShell>
  );
}
