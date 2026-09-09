import { AdminAiCallCenterBoard } from "@/demo/callcenter/AdminAiCallCenterBoard";

export function AdminCallCenter() {
  const isDemoEnabled = import.meta.env.VITE_ENABLE_CALL_CENTER_DEMO === "true";

  if (!isDemoEnabled) {
    return (
      <div className="p-6 text-center text-slate-500 bg-slate-50 border rounded-lg m-4">
        <h3 className="font-bold text-slate-700 text-sm mb-1">AI 콜센터 데모 비활성화됨</h3>
        <p className="text-xs">이 기능은 VITE_ENABLE_CALL_CENTER_DEMO 피처플래그 뒤에 보호되어 있습니다.</p>
      </div>
    );
  }

  return (
    <div style={{ color: "var(--admin-text-main)" }}>
      <div style={{ marginBottom: "12px", background: "rgba(59, 130, 246, 0.15)", border: "1px solid #3b82f6", borderRadius: "8px", padding: "8px 14px", color: "var(--admin-bg)", fontSize: "12px", fontWeight: 700 }}>
        [데모 연구 환경] 개발자 및 시스템 총괄 전용 화면입니다. 실제 운영 전화망 연동 전 시뮬레이션 환경입니다.
      </div>
      <AdminAiCallCenterBoard />
    </div>
  );
}

export default AdminCallCenter;