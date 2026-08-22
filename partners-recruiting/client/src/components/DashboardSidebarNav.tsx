import {
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Award, ClipboardList, FileText, LayoutDashboard, Link2, LogOut, MailCheck, PanelLeft, Settings } from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";

export type StaffRole = "agent" | "manager" | "admin";

export const menuItems = [
  { icon: LayoutDashboard, label: "운영 개요", path: "/admin", roles: ["agent", "manager", "admin"] as StaffRole[] },
  { icon: ClipboardList, label: "상담 신청", path: "/admin/leads", roles: ["agent", "manager", "admin"] as StaffRole[] },
  { icon: MailCheck, label: "자동 발송", path: "/admin/messages", roles: ["agent", "manager", "admin"] as StaffRole[] },
  { icon: FileText, label: "콘텐츠 관리", path: "/admin/content", roles: ["manager", "admin"] as StaffRole[] },
  { icon: LayoutDashboard, label: "캠페인·분석", path: "/admin/campaigns", roles: ["manager", "admin"] as StaffRole[] },
  { icon: Link2, label: "추천인 코드", path: "/admin/referrals", roles: ["manager", "admin"] as StaffRole[] },
  { icon: Award, label: "파트너스 실적", path: "/admin/referral-performance", roles: ["manager", "admin"] as StaffRole[] },
  { icon: Settings, label: "운영 설정", path: "/admin/settings", roles: ["admin"] as StaffRole[] },
];

export function DashboardSidebarNav() {
  const [location, setLocation] = useLocation();
  const { user, logout } = useAuth();
  const { toggleSidebar } = useSidebar();
  const role = (user?.role ?? "agent") as StaffRole;

  const accessibleMenuItems = menuItems.filter((item) =>
    item.roles.includes(role)
  );

  return (
    <>
      <SidebarHeader className="p-4 border-b">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <span className="text-primary font-bold">COWAY</span>
            <span className="text-xs text-muted-foreground">파트너스 관리</span>
          </div>
          <button
            type="button"
            onClick={toggleSidebar}
            className="p-1 rounded hover:bg-muted md:hidden"
            aria-label="사이드바 닫기"
          >
            <PanelLeft size={18} />
          </button>
        </div>
      </SidebarHeader>

      <SidebarContent className="p-2">
        <SidebarMenu>
          {accessibleMenuItems.map((item) => {
            const Icon = item.icon;
            const isActive = location === item.path;
            return (
              <SidebarMenuItem key={item.path}>
                <SidebarMenuButton
                  isActive={isActive}
                  onClick={() => setLocation(item.path)}
                  tooltip={item.label}
                  className="gap-3"
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarContent>

      <SidebarFooter className="p-4 border-t">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-3 w-full p-2 rounded-lg hover:bg-muted transition-colors text-left"
            >
              <Avatar className="size-8">
                <AvatarFallback>{user?.name?.[0] ?? "관"}</AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user?.name ?? "운영자"}</p>
                <p className="text-xs text-muted-foreground capitalize">{user?.role ?? "staff"}</p>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={() => logout()} className="text-destructive gap-2">
              <LogOut size={16} />
              <span>로그아웃</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
    </>
  );
}