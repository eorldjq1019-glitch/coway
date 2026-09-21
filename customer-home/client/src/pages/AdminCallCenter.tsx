import AdminShell from "./AdminShell";
import { AdminAiCallCenterBoard } from "@/demo/callcenter/AdminAiCallCenterBoard";

export default function AdminCallCenter() {
  return (
    <AdminShell
      title="AI 콜센터 & CTI 관제 (데모)"
      eyebrow="COWAY VOICE AI DEMO"
    >
      <div style={{ color: "var(--admin-text-main)" }}>
        <div style={{ marginBottom: "12px", background: "var(--admin-accent-glow)", border: "1px solid var(--admin-accent)", borderRadius: "8px", padding: "8px 14px", color: "var(--admin-text-main)", fontSize: "12px", fontWeight: 700 }}>
          [데모 연구 환경] 개발자 및 시스템 총괄 전용 화면입니다. 실제 운영 전화망 연동 전 시뮬레이션 환경입니다.
        </div>
        <AdminAiCallCenterBoard />
      </div>
    </AdminShell>
  );
}
