import React from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useI18n } from "@/lib/i18n/useI18n";
import { formatKoreanDate } from "./AgentAssignPauseControl";
import { leaveDays } from "../../../../shared/leavePeriod.js";
import type { PublicUser } from "@/../../server/db/admin.users";

export interface StaffApprovalTabsProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  pendingUsers: PublicUser[];
  activeUsers: PublicUser[];
  leaveUsers: PublicUser[];
  rejectedUsers: PublicUser[];
  renderUserCard: (u: PublicUser) => React.ReactNode;
  todayKst: string;
  isLoading?: boolean;
}

export function StaffApprovalTabs({
  currentTab,
  onTabChange,
  pendingUsers,
  activeUsers,
  leaveUsers,
  rejectedUsers,
  renderUserCard,
  todayKst,
  isLoading,
}: StaffApprovalTabsProps) {
  const { t } = useI18n();

  const renderLeaveBanner = (u: PublicUser) => {
    if (!u.assignPausedUntil) return null;
    const rem = leaveDays(todayKst, u.assignPausedUntil);
    const periodText = u.assignPauseFrom
      ? `${formatKoreanDate(u.assignPauseFrom)} ~ ${formatKoreanDate(u.assignPausedUntil)}`
      : `시작일 미기록 ~ ${formatKoreanDate(u.assignPausedUntil)}`;
    const remText = rem !== null ? `남은 ${rem}일` : "";
    return (
      <div
        style={{
          marginTop: "4px",
          padding: "4px 8px",
          background: "#fef3c7",
          color: "#92400e",
          borderRadius: "4px",
          fontSize: "11px",
          fontWeight: 600,
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <span>{periodText}</span>
        {remText && <span>{remText}</span>}
      </div>
    );
  };

  return (
    <Tabs value={currentTab} onValueChange={onTabChange}>
      <TabsList
        style={{
          display: "flex",
          flexWrap: "wrap",
          width: "100%",
          justifyContent: "flex-start",
          gap: "6px",
          padding: "4px",
          background: "var(--admin-card)",
          borderRadius: "8px",
          border: "1px solid var(--admin-card-border)",
        }}
      >
        <TabsTrigger value="pending" style={{ padding: "6px 12px", fontSize: "12px", fontWeight: 600 }}>
          {t("agentPause.tabPending", { count: pendingUsers.length, defaultValue: `승인 대기 (${pendingUsers.length})` })}
          {pendingUsers.length > 0 && <span className="admin-pulse-badge" style={{ marginLeft: "4px" }}>NEW</span>}
        </TabsTrigger>
        <TabsTrigger value="active" style={{ padding: "6px 12px", fontSize: "12px", fontWeight: 600 }}>
          {t("agentPause.tabActive", { count: activeUsers.length, defaultValue: `활동 중 (${activeUsers.length})` })}
        </TabsTrigger>
        <TabsTrigger value="leave" style={{ padding: "6px 12px", fontSize: "12px", fontWeight: 600 }}>
          {t("agentPause.tabLeave", { count: leaveUsers.length, defaultValue: `휴가 (${leaveUsers.length})` })}
        </TabsTrigger>
        <TabsTrigger value="rejected" style={{ padding: "6px 12px", fontSize: "12px", fontWeight: 600 }}>
          {t("agentPause.tabRejected", { count: rejectedUsers.length, defaultValue: `거절·퇴사 (${rejectedUsers.length})` })}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="pending" className="admin-user-list" style={{ marginTop: "12px" }}>
        {pendingUsers.map(renderUserCard)}
        {!isLoading && pendingUsers.length === 0 && (
          <div className="admin-empty-state">대기 중인 신규 가입자가 없습니다.</div>
        )}
      </TabsContent>

      <TabsContent value="active" className="admin-user-list" style={{ marginTop: "12px" }}>
        {activeUsers.map(renderUserCard)}
        {!isLoading && activeUsers.length === 0 && (
          <div className="admin-empty-state">활동 중인 관리자 또는 상담원이 없습니다.</div>
        )}
      </TabsContent>

      <TabsContent value="leave" className="admin-user-list" style={{ marginTop: "12px" }}>
        {leaveUsers.map((u) => (
          <div key={u.id} style={{ display: "flex", flexDirection: "column" }}>
            {renderLeaveBanner(u)}
            {renderUserCard(u)}
          </div>
        ))}
        {!isLoading && leaveUsers.length === 0 && (
          <div className="admin-empty-state">현재 휴가 또는 배정 제외 중인 직원이 없습니다.</div>
        )}
      </TabsContent>

      <TabsContent value="rejected" className="admin-user-list" style={{ marginTop: "12px" }}>
        {rejectedUsers.map(renderUserCard)}
        {!isLoading && rejectedUsers.length === 0 && (
          <div className="admin-empty-state">거절 또는 퇴사 처리된 계정이 없습니다.</div>
        )}
      </TabsContent>
    </Tabs>
  );
}

export default StaffApprovalTabs;
