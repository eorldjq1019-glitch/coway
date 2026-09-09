import React from "react";
import { Redirect } from "wouter";

/**
 * CL-N2: 관리자 승인 센터(AdminUserApproval)로 통합되었습니다.
 * 기존 즐겨찾기 및 라우트 유지를 위해 /admin/approvals 로 리다이렉트합니다.
 */
export function AdminStaffApprovals() {
  return <Redirect to="/admin/approvals" replace />;
}

export default AdminStaffApprovals;