import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { ShieldAlert } from "lucide-react";
import { useLocation } from "wouter";
import { canAccessAdminRoute } from "@/lib/adminAccess";

export default function AdminShell({ children }: { children: React.ReactNode }) {
  return <DashboardLayout><AdminRoleGate>{children}</AdminRoleGate></DashboardLayout>;
}

function AdminRoleGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [location] = useLocation();
  if (!user || !["agent", "manager", "admin"].includes(user.role)) return <div className="admin-denied"><ShieldAlert size={34} /><h1>운영 권한이 필요합니다.</h1><p>상담원·팀장·관리자 계정에 운영 권한이 부여된 후 대시보드를 이용할 수 있습니다.</p></div>;
  if (!canAccessAdminRoute(user.role, location)) return <div className="admin-denied"><ShieldAlert size={34} /><h1>이 메뉴의 권한이 필요합니다.</h1><p>상담원은 상담과 발송 준비를, 팀장은 콘텐츠·캠페인을, 관리자는 전체 운영 설정을 관리할 수 있습니다.</p></div>;
  return <>{children}</>;
}
