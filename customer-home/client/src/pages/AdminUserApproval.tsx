import { ShieldAlert, ShieldCheck, UserCheck, UserX, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import AdminShell from "./AdminShell";
import "./AdminUserApproval.css";

const ROLE_LABELS: Record<string, string> = {
  developer: "개발자",
  super_admin: "개발자",
  president: "대표(사장님)",
  manager: "지점장/팀장",
  agent: "상담원",
  pending: "승인 대기",
  rejected: "거절됨",
};

export default function AdminUserApproval() {
  const utils = trpc.useUtils();
  const meQuery = trpc.admin.me.useQuery();
  const isAuthorized = meQuery.data?.role === "president" || meQuery.data?.role === "developer" || meQuery.data?.role === "super_admin";

  const usersQuery = trpc.admin.listUsers.useQuery(undefined, {
    enabled: isAuthorized,
  });

  const setUserRole = trpc.admin.setUserRole.useMutation({
    onSuccess: () => {
      utils.admin.listUsers.invalidate();
      toast.success("사용자 권한이 성공적으로 변경되었습니다.");
    },
    onError: (err) => {
      toast.error(err.message || "권한 변경에 실패했습니다.");
    },
  });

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

  const users = usersQuery.data ?? [];
  const pendingUsers = users.filter((u) => u.role === "pending");
  const activeAdmins = users.filter((u) => u.role === "agent" || u.role === "manager" || u.role === "president");
  const rejectedUsers = users.filter((u) => u.role === "rejected");

  return (
    <AdminShell eyebrow="ADMINISTRATION" title="관리자 승인 센터">
      <div className="admin-approval-page">
        <header className="admin-approval-hero">
          <div>
            <div className="admin-section-label">ACCESS GOVERNANCE</div>
            <h1>관리자 승인 및 권한 관리</h1>
            <p>신규 관리자 신청을 검토하고 상담원 또는 팀장 권한을 부여합니다.</p>
          </div>
          <ShieldCheck size={28} color="#c26a3d" />
        </header>

        <div className="admin-approval-kpis">
          <div className="admin-approval-kpi"><span>승인 대기</span><strong>{pendingUsers.length}명</strong></div>
          <div className="admin-approval-kpi"><span>운영 중인 관리자</span><strong>{activeAdmins.length}명</strong></div>
          <div className="admin-approval-kpi"><span>거절된 계정</span><strong>{rejectedUsers.length}명</strong></div>
        </div>

        <section className="admin-approval-section">
          <div className="admin-approval-heading">
            <h2>승인 대기 신청 ({pendingUsers.length})</h2>
          </div>
          <div className="admin-user-list">
            {pendingUsers.length ? pendingUsers.map((user) => (
              <div className="admin-user-card" key={user.id || user.openId}>
                <div className="admin-user-info">
                  <div className="admin-user-main">
                    <strong>{user.name || user.email || "이름 미설정"}</strong>
                    <span className="admin-role-badge role-pending">대기 중</span>
                    {user.requestedRole && (
                      <span className={`admin-role-badge role-${user.requestedRole}`}>
                        희망: {ROLE_LABELS[user.requestedRole] ?? user.requestedRole}
                      </span>
                    )}
                  </div>
                  <div className="admin-user-meta">
                    <span>이메일: {user.email || "미제공"}</span>
                    {user.phone && <span>연락처: {user.phone}</span>}
                    <span>가입일: {new Date(user.createdAt).toLocaleDateString("ko-KR")}</span>
                  </div>
                </div>
                <div className="admin-user-actions">
                  <Button size="sm" variant="default" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "agent" })}>
                    <UserCheck size={14} className="mr-1" /> 상담원으로 승인
                  </Button>
                  <Button size="sm" variant="secondary" className="admin-btn-manager" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "manager" })}>
                    <ShieldCheck size={14} className="mr-1" /> 팀장으로 승인
                  </Button>
                  <Button size="sm" variant="outline" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "rejected" })}>
                    <UserX size={14} className="mr-1" /> 거절
                  </Button>
                </div>
              </div>
            )) : <div className="admin-empty-state">현재 대기 중인 승인 신청이 없습니다.</div>}
          </div>
        </section>

        <section className="admin-approval-section">
          <div className="admin-approval-heading">
            <h2>운영 관리자 목록 ({activeAdmins.length})</h2>
          </div>
          <div className="admin-user-list">
            {activeAdmins.map((user) => (
              <div className="admin-user-card" key={user.id || user.openId}>
                <div className="admin-user-info">
                  <div className="admin-user-main">
                    <strong>{user.name || user.email || "관리자"}</strong>
                    <span className={`admin-role-badge role-${user.role}`}>{ROLE_LABELS[user.role] ?? user.role}</span>
                  </div>
                  <div className="admin-user-meta">
                    <span>이메일: {user.email || "미제공"}</span>
                    {user.phone && <span>연락처: {user.phone}</span>}
                    <span>마지막 로그인: {new Date(user.lastSignedIn).toLocaleString("ko-KR")}</span>
                  </div>
                </div>
                <div className="admin-user-actions">
                  {user.role === "super_admin" ? (
                    <span className="admin-role-badge role-super_admin">최고관리자 (변경 불가)</span>
                  ) : (
                    <>
                      <Select value={user.role} onValueChange={(val) => setUserRole.mutate({ openId: user.openId, role: val as "agent" | "manager" })} disabled={setUserRole.isPending}>
                        <SelectTrigger className="w-[120px] h-8 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="agent">상담원</SelectItem>
                          <SelectItem value="manager">관리자팀장</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button size="sm" variant="ghost" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "pending" })}>
                        승인 취소 (대기로 복구)
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {rejectedUsers.length > 0 && (
          <section className="admin-approval-section">
            <div className="admin-approval-heading">
              <h2>거절된 사용자 ({rejectedUsers.length})</h2>
            </div>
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
                      <RotateCcw size={14} className="mr-1" /> 상담원으로 승인
                    </Button>
                    <Button size="sm" variant="outline" className="admin-btn-manager-outline" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "manager" })}>
                      <ShieldCheck size={14} className="mr-1" /> 팀장으로 승인
                    </Button>
                    <Button size="sm" variant="ghost" disabled={setUserRole.isPending} onClick={() => setUserRole.mutate({ openId: user.openId, role: "pending" })}>
                      대기 상태로 변경
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </AdminShell>
  );
}
