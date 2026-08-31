import AdminShell from "./AdminShell";
import { AdminAiCallCenterBoard } from "@/components/admin/callcenter/AdminAiCallCenterBoard";

export default function AdminCallCenter() {
  return (
    <AdminShell
      title="AI 콜센터 & CTI 관제"
      eyebrow="COWAY VOICE AI"
    >
      <AdminAiCallCenterBoard />
    </AdminShell>
  );
}
