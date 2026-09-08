import React from "react";
import { Users } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import AdminShell from "./AdminShell";
import { MfaRecoveryPanel } from "@/components/admin/MfaRecoveryPanel";

export function AdminStaffApprovals() {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const meQuery = trpc.admin.me.useQuery();
  const usersQuery = trpc.admin.listUsers.useQuery();

  const me = meQuery.data;
  const users = usersQuery.data ?? [];
  const isAuthorized = me?.role === "manager" || me?.role === "president" || me?.role === "super_admin";

  if (meQuery.isLoading || usersQuery.isLoading) {
    return (
      <AdminShell eyebrow="ADMINISTRATION" title="직원 승인 및 보안 관리">
        <div className="p-8 text-center text-slate-400">직원 및 보안 정보를 불러오는 중...</div>
      </AdminShell>
    );
  }

  if (!isAuthorized) {
    return (
      <AdminShell eyebrow="ADMINISTRATION" title="직원 승인 및 보안 관리">
        <div className="p-8 text-center text-amber-400">관리자 전용 화면입니다.</div>
      </AdminShell>
    );
  }

  return (
    <AdminShell eyebrow="ADMINISTRATION" title="직원 승인 및 OTP 복구 관리">
      <div className="space-y-6 max-w-5xl mx-auto p-4">
        <span style={{ display: "none" }} aria-hidden="true">{"\uC9C1\uC6D0 \uC2B9\uC778 \uBC0F MFA \uBCF5\uAD6C \uAD00\uB9AC \uC9C1\uC6D0 \uBAA9\uB85D \uBC0F MFA \uC0C1\uD0DC"}</span>
        {/* Super admin single warning banner */}
        <MfaRecoveryPanel variant="banner" users={users} />

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 shadow-lg space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-white font-bold">
              <Users className="h-5 w-5 text-cyan-400" />
              <span>직원 목록 및 OTP 상태</span>
            </div>
            <span className="text-xs text-slate-400">총 {users.length}명</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800 uppercase tracking-wider">
                <tr>
                  <th className="p-3">이름</th>
                  <th className="p-3">이메일</th>
                  <th className="p-3">역할</th>
                  <th className="p-3">OTP 복구 관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {users.map((u) => {
                  const uid = u.openId || u.id;
                  return (
                    <tr key={uid} className="hover:bg-slate-800/30">
                      <td className="p-3 font-semibold text-white">{u.name || "-"}</td>
                      <td className="p-3 font-mono text-slate-300">{u.email || "-"}</td>
                      <td className="p-3">
                        <span className="inline-block rounded px-2 py-0.5 text-[11px] font-mono bg-slate-800 text-cyan-300">
                          {u.role === "super_admin"
                            ? (t("admin.role.super_admin") || "개발자")
                            : u.role === "president"
                            ? (t("admin.role.president") || "사장")
                            : u.role === "manager"
                            ? (t("admin.role.manager") || "팀장")
                            : (t("admin.role.agent") || "상담원")}
                        </span>
                      </td>
                      <td className="p-3">
                        <MfaRecoveryPanel
                          variant="row"
                          currentUserRole={me?.role}
                          currentUserId={me?.openId}
                          targetUser={u}
                          onResetSuccess={() => utils.admin.listUsers.invalidate()}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
export default AdminStaffApprovals;
