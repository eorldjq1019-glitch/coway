import { Link } from "wouter";
import { ADMIN_BASE } from "@/lib/adminPath";

export function AdminFeatureOffNotice() {
  return (
    <main role="status" style={{ minHeight: "60vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: 24, color: "var(--admin-text-main)", background: "var(--admin-bg)" }}>
      <h1 style={{ fontSize: 18, fontWeight: 700 }}>지금은 꺼져 있는 기능입니다</h1>
      <p style={{ fontSize: 14, color: "var(--admin-text-muted)" }}>개발자 화면에서 이 기능을 꺼 두었습니다. 켜려면 개발자에게 요청하세요.</p>
      <Link href={ADMIN_BASE} style={{ fontSize: 14, fontWeight: 600, color: "var(--admin-accent-text)" }}>관리자 첫 화면으로</Link>
    </main>
  );
}
