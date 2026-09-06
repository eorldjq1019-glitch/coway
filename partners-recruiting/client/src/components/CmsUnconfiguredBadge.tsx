import React from "react";

export function checkIsAdmin(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("admin") === "1" || params.get("admin") === "true" || params.get("preview") === "admin") {
      return true;
    }
    if (typeof document !== "undefined" && (document.cookie.includes("coway_session") || document.cookie.includes("app_session_id") || document.cookie.includes("admin=true"))) {
      return true;
    }
    if (typeof window.localStorage !== "undefined" && (window.localStorage.getItem("coway_admin") === "true" || window.localStorage.getItem("isAdmin") === "true")) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function CmsUnconfiguredBadge({ label }: { label: string }) {
  if (!checkIsAdmin()) return null;
  return (
    <span
      data-testid="cms-unconfigured-badge"
      className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-300 ml-2 align-middle shadow-xs"
      title="관리자 화면: CMS 데이터가 등록되지 않아 기본 폴백이 표시 중입니다."
    >
      CMS 미입력: {label}
    </span>
  );
}
