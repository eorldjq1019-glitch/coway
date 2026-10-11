import React from "react";
import { Lock, ArrowRight } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { adminPath } from "@/lib/adminPath";

export function AdminIntegrationSettings() {
  const me = trpc.admin.me.useQuery();
  const role = me.data?.role ?? "";
  const canAccessDev = ["super_admin", "president"].includes(role);

  return (
    <div style={{ background: "var(--admin-card)", padding: "24px", borderRadius: "8px", border: "1px solid var(--admin-card-border)", color: "var(--admin-text-main)", marginBottom: "24px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
        <Lock size={16} color="var(--admin-success)" />
        <h3 style={{ fontSize: "15px", fontWeight: 700, margin: 0 }}>외부 API · 연동 키 관리 안내</h3>
      </div>
      <p style={{ fontSize: "13px", color: "var(--admin-text-muted)", margin: "0 0 14px 0", lineHeight: 1.5 }}>
        외부 API·연동 키는 개발자 기능 제어 센터에서 관리합니다.
      </p>
      {canAccessDev ? (
        <a
          href={adminPath("/developer-console")}
          style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: 600, color: "var(--admin-success-text)", textDecoration: "underline" }}
        >
          개발자 기능 제어 센터 바로가기 <ArrowRight size={13} />
        </a>
      ) : (
        <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>
          (접근 권한이 있는 관리자만 설정할 수 있습니다)
        </span>
      )}
    </div>
  );
}

export default AdminIntegrationSettings;
