import { useState } from "react";
import { ShieldAlert, ShieldCheck, UserCheck, UserX, RotateCcw, ChevronDown, ChevronRight, Clock, Ban, Crown, Edit2, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import AdminShell from "./AdminShell";
import "./AdminUserApproval.css";

const ROLE_LABELS: Record<string, string> = {
  developer: "개발자", super_admin: "개발자", president: "대표(사장님)",
  manager: "지점장/팀장", agent: "상담원", pending: "승인 대기", rejected: "거절됨",
};

export default function AdminUserApproval() {
  const utils = trpc.useUtils();
  const meQuery = trpc.admin.me.useQuery();
  const isAuthorized = meQuery.data?.role === "president" || meQuery.data?.role === "developer" || meQuery.data?.role === "super_admin";
  const isDev = meQuery.data?.role === "developer" || meQuery.data?.role === "super_admin";

  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");

  const usersQuery = trpc.admin.listUsers.useQuery(undefined, { enabled: isAuthorized });
  const setUserRole = trpc.admin.setUserRole.useMutation({
    onSuccess: () => { utils.admin.listUsers.invalidate(); toast.success("사용자 권한이 변경되었습니다."); },
    onError: (err) => toast.error(err.message || "권한 변경 실패."),
  });

  const updateUserName = trpc.admin.updateUserName.useMutation({
    onSuccess: () => { setEditingUserId(null); utils.admin.listUsers.invalidate(); toast.success("직원 이름이 수정되었습니다."); },
    onError: (err) => toast.error(err.message || "이름 수정 실패."),
  });

  const users = usersQuery.data ?? [];
  const pendingUsers = users.filter((u) => u.role === "pending");
  const activeAdmins = users.filter((u) => u.role === "agent" || u.role === "manager" || u.role === "president");
  const rejectedUsers = users.filter((u) => u.role === "rejected");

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
    if (editingUserId === (user.openId || user.id)) {
      return (
        <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
          <Input size={1} value={editingName} onChange={(e) => setEditingName(e.target.value)} style={{ height: "24px", fontSize: "12px", width: "120px" }} />
          <Button size="sm" onClick={() => updateUserName.mutate({ openId: user.openId, name: editingName })} disabled={updateUserName.isPending || !editingName.trim()} style={{ height: "24px", padding: "0 6px" }}><Check size={12} /></Button>
          <Button size="sm" variant="ghost" onClick={() => setEditingUserId(null)} style={{ height: "24px", padding: "0 6px" }}><X size={12} /></Button>
        </div>
      );
    }
    return (
      <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
        <strong>{user.name || user.email || "미입력"}</strong>
        <button type="button" onClick={() => { setEditingUserId(user.openId || user.id); setEditingName(user.name || ""); }} style={{ border: "none", background: "none", cursor: "pointer", color: "#a25530" }} title="이름 수정"><Edit2 size={12} /></button>
      </div>
    );
  };

  return (
    <AdminShell eyebrow="ADMINISTRATION" title="관리자 승인 센터">
      <div className="admin-approval-page">
        <header className="admin-approval-hero">
          <div><span className="admin-section-label">USER ACCESS CONTROL</span><h1>지점 관리자 승인 & 역할 관리 센터</h1><p>신규 가입한 운영자를 검토하고 직급 및 이름을 관리합니다.</p></div>
          <ShieldCheck size={32} />
        </header>

        {/* 1. Pending */}
        <section className="admin-approval-section">
          <button type="button" className="admin-approval-accordion-head" onClick={() => setOpenPending(!openPending)}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}><Clock size={16} color="#d46f3a" /><h2>신규 가입 승인 대기자 ({pendingUsers.length})</h2>{pendingUsers.length > 0 && <span className="admin-pulse-badge">NEW</span>}</div>
            {openPending ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
          {openPending && (
            <div className="admin-user-list">
              {pendingUsers.map((user) => (
                <div className="admin-user-card" key={user.id || user.openId}>
                  <div className="admin-user-info">
                    <div className="admin-user-main">{renderNameEditor(user)}<span className="admin-role-badge role-pending">승인 대기</span>{user.requestedRole && <span className="admin-requested-role-badge">희망: {ROLE_LABELS[user.requestedRole] || user.requestedRole}</span>}</div>
                    <div className="admin-user-meta"><span>이메일: {user.email || "미제공"}</span>{user.phone && <span>연락처: {user.phone}</span>}<span>가입일: {new Date(user.createdAt).toLocaleDateString("ko-KR")}</span></div>
                  </div>
                  <div className="admin-user-actions">
                    {isDev && <Button size="sm" style={{ background: "#7c3aed", color: "#ffffff", border: "1px solid #6d28d9", fontWeight: 700 }} disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "president" })}><Crown size={14} className="mr-1" /> 사장(대표) 승인</Button>}
                    <Button size="sm" style={{ background: "#059669", color: "#ffffff", border: "1px solid #047857", fontWeight: 700 }} disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "agent" })}><UserCheck size={14} className="mr-1" /> 상담원 승인</Button>
                    <Button size="sm" style={{ background: "#4338ca", color: "#ffffff", border: "1px solid #3730a3", fontWeight: 700 }} disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "manager" })}><ShieldCheck size={14} className="mr-1" /> 팀장 승인</Button>
                    <Button size="sm" variant="destructive" style={{ background: "#dc2626", color: "#ffffff", border: "1px solid #b91c1c", fontWeight: 700 }} disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "rejected" })}><UserX size={14} className="mr-1" /> 거절</Button>
                  </div>
                </div>
              ))}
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
              {activeAdmins.map((user) => (
                <div className="admin-user-card" key={user.id || user.openId}>
                  <div className="admin-user-info">
                    <div className="admin-user-main">{renderNameEditor(user)}<span className={`admin-role-badge role-${user.role}`}>{ROLE_LABELS[user.role] || user.role}</span></div>
                    <div className="admin-user-meta"><span>이메일: {user.email || "미제공"}</span>{user.phone && <span>연락처: {user.phone}</span>}<span>최근접속: {user.lastSignedIn ? new Date(user.lastSignedIn).toLocaleDateString("ko-KR") : "없음"}</span></div>
                  </div>
                  <div className="admin-user-actions">
                    {isDev && user.role !== "president" && <Button size="sm" style={{ background: "#7c3aed", color: "#ffffff", border: "1px solid #6d28d9", fontWeight: 700 }} disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "president" })}><Crown size={14} className="mr-1" /> 사장(대표) 승격</Button>}
                    {user.role === "agent" && <Button size="sm" variant="outline" style={{ border: "1px solid #4338ca", color: "#4338ca", background: "#ffffff", fontWeight: 700 }} disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "manager" })}><ShieldCheck size={14} className="mr-1" /> 팀장 승격</Button>}
                    {user.role === "manager" && <Button size="sm" variant="outline" style={{ border: "1px solid #059669", color: "#059669", background: "#ffffff", fontWeight: 700 }} disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "agent" })}><UserCheck size={14} className="mr-1" /> 상담원 전환</Button>}
                    <Button size="sm" variant="destructive" style={{ background: "#dc2626", color: "#ffffff", border: "1px solid #b91c1c", fontWeight: 700 }} disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "rejected" })}>권한 회수</Button>
                  </div>
                </div>
              ))}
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
                {rejectedUsers.map((user) => (
                  <div className="admin-user-card" key={user.id || user.openId}>
                    <div className="admin-user-info">
                      <div className="admin-user-main">{renderNameEditor(user)}<span className="admin-role-badge role-rejected">거절됨</span></div>
                      <div className="admin-user-meta"><span>이메일: {user.email || "미제공"}</span>{user.phone && <span>연락처: {user.phone}</span>}</div>
                    </div>
                    <div className="admin-user-actions">
                      <Button size="sm" variant="outline" style={{ border: "1px solid #059669", color: "#059669", background: "#ffffff", fontWeight: 700 }} disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "agent" })}><RotateCcw size={14} className="mr-1" /> 상담원 복구</Button>
                      <Button size="sm" variant="outline" style={{ border: "1px solid #4338ca", color: "#4338ca", background: "#ffffff", fontWeight: 700 }} disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "manager" })}><ShieldCheck size={14} className="mr-1" /> 팀장 복구</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </AdminShell>
  );
}
