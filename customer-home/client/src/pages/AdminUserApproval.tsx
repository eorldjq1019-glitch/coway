import { useState } from "react";
import { ShieldAlert, ShieldCheck, Clock, Ban, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import AdminShell from "./AdminShell";
import { MfaRecoveryPanel } from "@/components/admin/MfaRecoveryPanel";
import { AdminUserPurgeRow } from "@/components/admin/AdminUserPurgeRow";
import { AdminUserPurgeModal } from "@/components/admin/AdminUserPurgeModal";
import { AdminUserPurgeMergeModal } from "@/components/admin/AdminUserPurgeMergeModal";
import { AdminUserPurgeConfirmModal } from "@/components/admin/AdminUserPurgeConfirmModal";
import { Button } from "@/components/ui/button";
import { AdminUserBranchPicker } from "@/components/admin/AdminUserBranchPicker";
import { AgentAssignPauseControl } from "@/components/admin/AgentAssignPauseControl";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { canForceLogout } from "@/lib/adminUiPerms";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { STAFF_TEXT } from "@/lib/staffText";
import { sortByDateDesc, sortByNameKo } from "@/lib/listSort";
import { LIST_SORT_TEXT } from "@/lib/listSortText";
import type { PublicUser } from "@/../../server/db/admin.users";
import "./AdminUserApproval.css";

// previewPurgeUser 사전 검증 후 purgeUser 연동
export default function AdminUserApproval() {
  const utils = trpc.useUtils();
  const meQuery = trpc.admin.me.useQuery();
  const isAuthorized = meQuery.data?.role === "president" || meQuery.data?.role === "super_admin";
  const usersQuery = trpc.admin.listUsers.useQuery(undefined, { enabled: isAuthorized });
  const unitsQuery = trpc.adminOps.organizationUnits.useQuery(undefined, { enabled: isAuthorized });
  const orgUnits = unitsQuery.data ?? [];

  const [search, setSearch] = useState("");
  const [openPending, setOpenPending] = useState(true), [openActive, setOpenActive] = useState(true), [openRejected, setOpenRejected] = useState(false);
  const [purgeTarget, setPurgeTarget] = useState<PublicUser | null>(null);
  const [mergeTarget, setMergeTarget] = useState<PublicUser | null>(null);
  const [confirmState, setConfirmState] = useState<{ isOpen: boolean; title: string; description: string; role: string; user?: PublicUser }>({ isOpen: false, title: "", description: "", role: "" });

  const forceLogoutMut = trpc.admin.forceLogout.useMutation({
    onSuccess: () => toast.success(ADMIN_STATE_TEXT.forceLogoutDone),
    onError: (err) => toast.error(err.message || ADMIN_STATE_TEXT.forceLogoutFail),
  });

  const setUserRole = trpc.admin.setUserRole.useMutation({
    onSuccess: () => { utils.admin.listUsers.invalidate(); utils.admin.me.invalidate(); toast.success("사용자 권한이 변경되었습니다."); setConfirmState({ ...confirmState, isOpen: false }); },
    onError: (err) => toast.error(err.message || "권한 변경 실패."),
  });

  const updateUserName = trpc.admin.updateUserName.useMutation({
    onSuccess: () => { utils.admin.listUsers.invalidate(); toast.success("직원 이름이 수정되었습니다."); },
    onError: (err) => toast.error(err.message || "이름 수정 실패."),
  });

  const users = usersQuery.data ?? [];
  const q = search.trim().toLowerCase();
  const filtered = users.filter((u) => !q || (u.name ?? "").toLowerCase().includes(q) || (u.email ?? "").toLowerCase().includes(q));
  const pendingUsers = sortByDateDesc(filtered.filter((u) => u.role === "pending"), (u) => u.createdAt);
  const activeAdmins = sortByNameKo(filtered.filter((u) => ["agent", "manager", "branch_manager", "president"].includes(u.role)), (u) => u.name);
  const rejectedUsers = filtered.filter((u) => ["rejected", "revoked", "resigned"].includes(u.role));

  if (meQuery.isLoading) return <AdminShell eyebrow="ADMINISTRATION" title="관리자 승인 센터"><div className="admin-empty-state">권한 정보를 확인하고 있습니다...</div></AdminShell>;
  if (!isAuthorized) return <AdminShell eyebrow="ADMINISTRATION" title="관리자 승인 센터"><div className="admin-no-access-card"><ShieldAlert size={32} color="var(--admin-danger)" /><h2>대표(사장님)/개발자 전용 화면입니다</h2><p>관리자 계정 승인 및 역할 관리는 대표/개발자 권한이 필요합니다.</p></div></AdminShell>;

  const handleConfirmAction = (action: "reject" | "revoke" | "resign", u: PublicUser) => {
    const name = u.name || u.email || "해당 직원";
    if (action === "reject") setConfirmState({ isOpen: true, title: "가입 거절 확인", description: `정말로 [${name}] 님의 가입을 거절하시겠습니까?`, role: "rejected", user: u });
    else if (action === "revoke") setConfirmState({ isOpen: true, title: "권한 회수 확인", description: `정말로 [${name}] 님의 관리자 권한을 회수하시겠습니까?`, role: "revoked", user: u });
    else if (action === "resign") setConfirmState({ isOpen: true, title: "퇴사 처리 확인", description: `정말로 [${name}] 님을 퇴사 처리하시겠습니까?`, role: "resigned", user: u });
  };

  const renderUserCard = (u: PublicUser) => (
    <div key={u.id} className="admin-user-card-wrapper">
      <AdminUserPurgeRow
        user={u}
        currentUserRole={meQuery.data?.role}
        currentUserId={meQuery.data?.openId}
        currentUserBranchId={meQuery.data?.branchId}
        isPending={setUserRole.isPending}
        onUpdateName={(id, name) => updateUserName.mutate({ openId: id, name })}
        onSetRole={(id, role) => setUserRole.mutate({ openId: id, role: role as any })}
        onRequestConfirm={handleConfirmAction}
        onOpenPurge={setPurgeTarget}
        onOpenMerge={setMergeTarget}
        onRefresh={() => utils.admin.listUsers.invalidate()}
      />
      {isAuthorized && (
        <AdminUserBranchPicker user={u} currentUserRole={meQuery.data?.role} orgUnits={orgUnits} onSuccess={() => utils.admin.listUsers.invalidate()} />
      )}
      {u.role === "agent" && (
        <AgentAssignPauseControl user={u} onSuccess={() => utils.admin.listUsers.invalidate()} />
      )}
      {canForceLogout(meQuery.data?.role, u.role) && (
        <div style={{ marginTop: "6px", display: "flex", justifyContent: "flex-end" }}>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="outline" disabled={forceLogoutMut.isPending} style={{ height: "24px", fontSize: "11px", borderColor: "var(--admin-danger)", color: "var(--admin-danger-text)" }}>
                {ADMIN_STATE_TEXT.forceLogoutBtn}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent style={{ background: "var(--admin-card)", borderColor: "var(--admin-card-border)", color: "var(--admin-text-main)" }}>
              <AlertDialogHeader>
                <AlertDialogTitle style={{ color: "var(--admin-text-main)" }}>{ADMIN_STATE_TEXT.forceLogoutTitle}</AlertDialogTitle>
                <AlertDialogDescription style={{ color: "var(--admin-text-muted)", fontSize: "12px" }}>{ADMIN_STATE_TEXT.forceLogoutConfirm}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel style={{ background: "var(--admin-bg)", color: "var(--admin-text-main)" }}>{ADMIN_STATE_TEXT.cancel}</AlertDialogCancel>
                <AlertDialogAction onClick={() => forceLogoutMut.mutate({ userId: u.openId || u.id })} style={{ background: "var(--admin-card)", border: "1px solid var(--admin-danger)", color: "var(--admin-danger-text)" }}>{ADMIN_STATE_TEXT.confirm}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </div>
  );

  return (
    <AdminShell eyebrow="ADMINISTRATION" title="관리자 승인 센터">
      <div className="admin-approval-page">
        <header className="admin-approval-hero">
          <div><h1>지점 관리자 승인 & 역할 관리 센터</h1><p>운영자 직급·계정 파기·OTP 복구를 통합 관리합니다.</p></div>
          <ShieldCheck size={32} color="var(--admin-accent-text)" />
        </header>

        <MfaRecoveryPanel variant="banner" users={users} />

        <div style={{ margin: "14px 0", display: "flex", gap: "8px", alignItems: "center" }}>
          <div style={{ position: "relative", width: "100%", maxWidth: "340px" }}>
            <Search size={14} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "var(--admin-text-muted)" }} />
            <Input placeholder="이름 또는 이메일 검색..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ paddingLeft: "32px", height: "34px", fontSize: "12px", background: "var(--admin-card)" }} />
          </div>
          <span style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>{usersQuery.isLoading ? STAFF_TEXT.loading : usersQuery.isError ? <>{ADMIN_STATE_TEXT.loadFailTitle} <Button size="sm" variant="outline" onClick={() => usersQuery.refetch()} style={{ height: "24px", fontSize: "11px" }}>{ADMIN_STATE_TEXT.retry}</Button></> : `총 ${filtered.length}명 / 전체 ${users.length}명`}</span>
        </div>

        <section className="admin-approval-section">
          <button type="button" className="admin-approval-accordion-head" onClick={() => setOpenPending(!openPending)}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}><Clock size={16} color="var(--admin-warning)" /><h2>신규 가입 승인 대기자 ({pendingUsers.length})</h2><span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>{LIST_SORT_TEXT.newestJoined}</span>{pendingUsers.length > 0 && <span className="admin-pulse-badge">NEW</span>}</div>
            <span>{openPending ? "▲" : "▼"}</span>
          </button>
          {openPending && (
            <div className="admin-user-list">
              {pendingUsers.map(renderUserCard)}
              {!usersQuery.isLoading && !usersQuery.isError && pendingUsers.length === 0 && <div className="admin-empty-state">대기 중인 신규 가입자가 없습니다.</div>}
            </div>
          )}
        </section>

        <section className="admin-approval-section">
          <button type="button" className="admin-approval-accordion-head" onClick={() => setOpenActive(!openActive)}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}><ShieldCheck size={16} color="var(--admin-success)" /><h2>활동 중인 관리자 및 상담원 ({activeAdmins.length})</h2><span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>{LIST_SORT_TEXT.byName}</span></div>
            <span>{openActive ? "▲" : "▼"}</span>
          </button>
          {openActive && (
            <div className="admin-user-list">
              {activeAdmins.map(renderUserCard)}
            </div>
          )}
        </section>

        {rejectedUsers.length > 0 && (
          <section className="admin-approval-section">
            <button type="button" className="admin-approval-accordion-head" onClick={() => setOpenRejected(!openRejected)}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}><Ban size={16} color="var(--admin-text-muted)" /><h2>거절 / 퇴사자 목록 ({rejectedUsers.length})</h2></div>
              <span>{openRejected ? "▲" : "▼"}</span>
            </button>
            {openRejected && (
              <div className="admin-user-list">
                {rejectedUsers.map(renderUserCard)}
              </div>
            )}
          </section>
        )}

        {purgeTarget && (
          <AdminUserPurgeModal user={purgeTarget} isOpen={Boolean(purgeTarget)} currentUserRole={meQuery.data?.role} onClose={() => setPurgeTarget(null)} onSuccess={() => utils.admin.listUsers.invalidate()} />
        )}
        {mergeTarget && (
          <AdminUserPurgeMergeModal user={mergeTarget} allUsers={users} isOpen={Boolean(mergeTarget)} onClose={() => setMergeTarget(null)} onSuccess={() => utils.admin.listUsers.invalidate()} />
        )}
        <AdminUserPurgeConfirmModal
          isOpen={confirmState.isOpen} title={confirmState.title} description={confirmState.description}
          confirmLabel="확인" isPending={setUserRole.isPending} onClose={() => setConfirmState({ ...confirmState, isOpen: false })}
          onConfirm={() => { if (confirmState.user) setUserRole.mutate({ openId: confirmState.user.openId || confirmState.user.id, role: confirmState.role as any }); }}
        />
      </div>
    </AdminShell>
  );
}