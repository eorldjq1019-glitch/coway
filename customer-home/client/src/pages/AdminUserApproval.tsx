import { useState } from "react";
import { ShieldAlert, ShieldCheck, UserCheck, UserX, RotateCcw, ChevronDown, ChevronRight, Users, Clock, Ban, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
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

  const usersQuery = trpc.admin.listUsers.useQuery(undefined, { enabled: isAuthorized });
  const setUserRole = trpc.admin.setUserRole.useMutation({
    onSuccess: () => {
      utils.admin.listUsers.invalidate();
      toast.success("사용자 권한이 성공적으로 변경되었습니다.");
    },
    onError: (err) => {
      toast.error(err.message || "권한 변경에 실패했습니다.");
    },
  });

  const users = usersQuery.data ?? [];
  const pendingUsers = users.filter((u) => u.role === "pending");
  const activeAdmins = users.filter((u) => u.role === "agent" || u.role === "manager" || u.role === "president");
  const rejectedUsers = users.filter((u) => u.role === "rejected");

  const [openPending, setOpenPending] = useState(true);
  const [openActive, setOpenActive] = useState(false);
  const [openRejected, setOpenRejected] = useState(false);

  if (meQuery.isLoading) {
    return (
      <AdminShell eyebrow="ADMINISTRATION" title="관리자 승인 센터">
        <div className="admin-empty-state">권한 정보를 확인하고 있습니다...</div>
      </AdminShell>
    );
  }

  if (!isAuthorized) {
    return (
      <AdminShell eyebrow="ADMINISTRATION" title="관리자 승인 센터">
        <div className="admin-no-access-card">
          <ShieldAlert size={32} color="#a3443d" />
          <h2>대표(사장님) 전용 화면입니다</h2>
          <p>관리자 계정 승인 및 역할 관리는 대표(사장님) 권한이 필요합니다.</p>
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell eyebrow="ADMINISTRATION" title="관리자 승인 센터">
      <div className="admin-approval-page">
        <header className="admin-approval-hero">
          <div>
            <span className="admin-section-label">USER ACCESS CONTROL</span>
            <h1>지점 관리자 승인 & 역할 관리 센터</h1>
            <p>신규 가입한 운영자를 검토하고 지점장/팀장 또는 상담원 권한을 부여합니다.</p>
          </div>
          <ShieldCheck size={32} />
        </header>

        {/* Section 1: Pending (2 choices: Manager or Agent) */}
        <section className="admin-approval-section">
          <button type="button" className="admin-approval-accordion-head" onClick={() => setOpenPending(!openPending)}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Clock size={16} color="#d46f3a" />
              <h2>신규 가입 승인 대기자 ({pendingUsers.length})</h2>
              {pendingUsers.length > 0 && <span className="admin-pulse-badge">NEW</span>}
            </div>
            {openPending ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
          {openPending && (
            <div className="admin-user-list">
              {pendingUsers.map((user) => (
                <div className="admin-user-card" key={user.id || user.openId}>
                  <div className="admin-user-info">
                    <div className="admin-user-main">
                      <strong>{user.name || user.email || "이름 미입력"}</strong>
                      <span className="admin-role-badge role-pending">승인 대기</span>
                      {user.requestedRole && <span className="admin-requested-role-badge">희망: {ROLE_LABELS[user.requestedRole] || user.requestedRole}</span>}
                    </div>
                    <div className="admin-user-meta">
                      <span>이메일: {user.email || "미제공"}</span>
                      {user.phone && <span>연락처: {user.phone}</span>}
                    </div>
                  </div>
                  <div className="admin-user-actions">
                    <Button size="sm" variant="outline" className="admin-btn-manager" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "manager" })}>
                      <ShieldCheck size={14} className="mr-1" /> 팀장으로 승인
                    </Button>
                    <Button size="sm" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "agent" })}>
                      <UserCheck size={14} className="mr-1" /> 상담원으로 승인
                    </Button>
                    <Button size="sm" variant="destructive" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "rejected" })}>
                      <UserX size={14} className="mr-1" /> 거절
                    </Button>
                  </div>
                </div>
              ))}
              {pendingUsers.length === 0 && <div className="admin-empty-state">현재 승인 대기 중인 사용자가 없습니다.</div>}
            </div>
          )}
        </section>

        {/* Section 2: Active (Can promote to President) */}
        <section className="admin-approval-section">
          <button type="button" className="admin-approval-accordion-head" onClick={() => setOpenActive(!openActive)}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Users size={16} color="#3f55ab" />
              <h2>활동 중인 관리자 ({activeAdmins.length})</h2>
            </div>
            {openActive ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
          {openActive && (
            <div className="admin-user-list">
              {activeAdmins.map((user) => (
                <div className="admin-user-card" key={user.id || user.openId}>
                  <div className="admin-user-info">
                    <div className="admin-user-main">
                      <strong>{user.name || user.email || "사용자"}</strong>
                      <span className={`admin-role-badge role-${user.role}`}>{ROLE_LABELS[user.role] || user.role}</span>
                    </div>
                    <div className="admin-user-meta">
                      <span>이메일: {user.email || "미제공"}</span>
                      {user.phone && <span>연락처: {user.phone}</span>}
                    </div>
                  </div>
                  <div className="admin-user-actions">
                    {user.role !== "president" && (
                      <Button size="sm" variant="outline" style={{ borderColor: "#d97706", color: "#b45309" }} disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "president" })}>
                        <Crown size={13} className="mr-1" /> 사장으로 승격
                      </Button>
                    )}
                    {user.role === "agent" && (
                      <Button size="sm" variant="outline" className="admin-btn-manager-outline" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "manager" })}>
                        팀장으로 승격
                      </Button>
                    )}
                    {user.role === "manager" && (
                      <Button size="sm" variant="outline" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "agent" })}>
                        상담원으로 전환
                      </Button>
                    )}
                    <Button size="sm" variant="destructive" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "rejected" })}>
                      권한 회수
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 3: Rejected */}
        {rejectedUsers.length > 0 && (
          <section className="admin-approval-section">
            <button type="button" className="admin-approval-accordion-head" onClick={() => setOpenRejected(!openRejected)}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Ban size={16} color="#8c796d" />
                <h2>거절 / 퇴사자 목록 ({rejectedUsers.length})</h2>
              </div>
              {openRejected ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
            {openRejected && (
              <div className="admin-user-list">
                {rejectedUsers.map((user) => (
                  <div className="admin-user-card" key={user.id || user.openId}>
                    <div className="admin-user-info">
                      <div className="admin-user-main">
                        <strong>{user.name || user.email || "사용자"}</strong>
                        <span className="admin-role-badge role-rejected">거절됨</span>
                      </div>
                      <div className="admin-user-meta">
                        <span>이메일: {user.email || "미제공"}</span>
                        {user.phone && <span>연락처: {user.phone}</span>}
                      </div>
                    </div>
                    <div className="admin-user-actions">
                      <Button size="sm" variant="outline" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "agent" })}>
                        <RotateCcw size={14} className="mr-1" /> 상담원 복구
                      </Button>
                      <Button size="sm" variant="outline" className="admin-btn-manager-outline" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "manager" })}>
                        <ShieldCheck size={14} className="mr-1" /> 팀장 복구
                      </Button>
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
