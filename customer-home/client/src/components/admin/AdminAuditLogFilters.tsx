import React from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export const ACTION_OPTIONS = [
  { value: "all", label: "전체 액션" },
  { value: "phone_unmasked", label: "번호 마스킹 해제 (phone_unmasked)" },
  { value: "role.update", label: "역할 권한 변경 (role.update)" },
  { value: "lead.delete", label: "리드/고객 삭제 (lead.delete)" },
  { value: "auth.login", label: "로그인 (auth.login)" },
  { value: "auth.logout", label: "로그아웃 (auth.logout)" },
  { value: "partner.approve", label: "파트너 승인 (partner.approve)" },
  { value: "partner.reject", label: "파트너 거절 (partner.reject)" },
  { value: "lock.steal", label: "락 강제 해제 (lock.steal)" },
  { value: "product.upsert", label: "제품 등록/수정 (product.upsert)" },
];

interface AdminAuditLogFiltersProps {
  from: string;
  setFrom: (val: string) => void;
  to: string;
  setTo: (val: string) => void;
  actorId: string;
  setActorId: (val: string) => void;
  action: string;
  setAction: (val: string) => void;
}

export function AdminAuditLogFilters({
  from,
  setFrom,
  to,
  setTo,
  actorId,
  setActorId,
  action,
  setAction,
}: AdminAuditLogFiltersProps) {
  return (
    <div
      style={{
        background: "var(--admin-card)",
        border: "1px solid var(--admin-card-border)",
        borderRadius: "8px",
        padding: "12px 16px",
        display: "flex",
        gap: "10px",
        flexWrap: "wrap",
        alignItems: "center",
      }}
    >
      <Input
        type="date"
        value={from}
        onChange={(e) => setFrom(e.target.value)}
        style={{ width: "140px", height: "34px", fontSize: "12px" }}
      />
      <span style={{ color: "var(--admin-text-muted)" }}>~</span>
      <Input
        type="date"
        value={to}
        onChange={(e) => setTo(e.target.value)}
        style={{ width: "140px", height: "34px", fontSize: "12px" }}
      />
      <div style={{ position: "relative", flex: 1, minWidth: "200px" }}>
        <Search
          size={14}
          style={{
            position: "absolute",
            left: "10px",
            top: "50%",
            transform: "translateY(-50%)",
            color: "var(--admin-text-muted)",
          }}
        />
        <Input
          value={actorId}
          onChange={(e) => setActorId(e.target.value)}
          placeholder="작업자 ID(actor) / 이메일 검색..."
          style={{ paddingLeft: "30px", height: "34px", fontSize: "13px" }}
        />
      </div>
      <select
        value={action}
        onChange={(e) => setAction(e.target.value)}
        style={{
          height: "34px",
          borderRadius: "6px",
          border: "1px solid var(--admin-card-border)",
          padding: "0 10px",
          fontSize: "12px",
          background: "var(--admin-card)",
          color: "var(--admin-text-main)",
        }}
      >
        {ACTION_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export default AdminAuditLogFilters;
