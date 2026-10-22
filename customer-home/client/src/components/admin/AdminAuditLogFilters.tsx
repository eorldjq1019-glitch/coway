import React, { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";

type ListInput = { actorId?: string; actorEmail?: string; action?: string; from?: string; to?: string; limit: number };

/** 첫 쪽 + "더 보기" 누적(같은 id 제거). 필터가 바뀌면 누적 초기화. */
export function useAuditLogPaging(baseInput: ListInput, limit: number) {
  const query = trpc.auditLogs.list.useQuery(baseInput, { retry: false });
  const utils = trpc.useUtils();
  const filterKey = JSON.stringify(baseInput);
  const [extra, setExtra] = useState<NonNullable<typeof query.data>>([]);
  const [lastPageFull, setLastPageFull] = useState<boolean | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  useEffect(() => { setExtra([]); setLastPageFull(null); }, [filterKey]);
  const first = query.data ?? [];
  const seen = new Set<string>();
  const logs = [...first, ...extra].filter((l) => (seen.has(l.id) ? false : (seen.add(l.id), true)));
  const hasMore = lastPageFull ?? first.length >= limit;
  const loadMore = async () => {
    const last = logs[logs.length - 1];
    if (!last) return;
    setLoadingMore(true);
    try {
      const page = await utils.auditLogs.list.fetch({ ...baseInput, before: new Date(last.createdAt).toISOString(), beforeId: last.id });
      setExtra((prev) => [...prev, ...page]);
      setLastPageFull(page.length >= limit);
    } catch {
      toast.error(ADMIN_STATE_TEXT.loadFailTitle);
    } finally {
      setLoadingMore(false);
    }
  };
  return { query, logs, hasMore, loadMore, loadingMore };
}

export const ACTION_OPTIONS = [
  { value: "all", label: "전체 액션" },
  { value: "consultation.unmask_phone", label: "번호 마스킹 해제 (consultation.unmask_phone)" },
  { value: "user.role_change", label: "역할 권한 변경 (user.role_change)" },
  { value: "lead.purge_pii", label: "리드/고객 삭제 (lead.purge_pii)" },
  { value: "mfa_auth_success", label: "로그인 (mfa_auth_success)" },
  { value: "user.force_logout", label: "로그아웃 (user.force_logout)" },
  { value: "partner.approve", label: "파트너 승인 (partner.approve)" },
  { value: "partner.reject", label: "파트너 거절 (partner.reject)" },
  { value: "consultation.force_unlock", label: "락 강제 해제 (consultation.force_unlock)" },
  { value: "consultation.unlock", label: "락 해제 (consultation.unlock)" },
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
