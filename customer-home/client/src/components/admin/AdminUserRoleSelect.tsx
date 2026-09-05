import React from "react";
import { useI18n } from "@/lib/i18n/useI18n";

export interface AdminUserRoleSelectProps {
  value: string;
  onChange: (role: string) => void;
  disabled?: boolean;
  className?: string;
  callerRole?: string;
}

export const ADMIN_ROLE_OPTIONS = [
  { value: "super_admin", labelKey: "admin.role.super_admin", fallback: "개발자" },
  { value: "president", labelKey: "admin.role.president", fallback: "사장" },
  { value: "manager", labelKey: "admin.role.manager", fallback: "팀장" },
  { value: "agent", labelKey: "admin.role.agent", fallback: "상담원" },
] as const;

export function AdminUserRoleSelect({
  value,
  onChange,
  disabled = false,
  className = "",
  callerRole,
}: AdminUserRoleSelectProps) {
  const { t } = useI18n();

  // Filter options based on caller role hierarchy if provided
  const availableOptions = ADMIN_ROLE_OPTIONS.filter((opt) => {
    if (!callerRole) return true;
    if (callerRole === "super_admin" || callerRole === "developer") return true;
    if (callerRole === "president") {
      return opt.value === "manager" || opt.value === "agent";
    }
    if (callerRole === "manager") {
      return opt.value === "agent";
    }
    return false;
  });

  const normalizedValue = value === "developer" ? "super_admin" : value;

  return (
    <select
      value={normalizedValue}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      aria-label="사용자 권한 선택"
      className={`rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none disabled:opacity-50 ${className}`}
    >
      {availableOptions.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {t(opt.labelKey) || opt.fallback}
        </option>
      ))}
    </select>
  );
}

export default AdminUserRoleSelect;
