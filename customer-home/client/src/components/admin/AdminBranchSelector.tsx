import { useState } from "react";
import { Building2, MapPin } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { BRANCH_UI_LABELS } from "@shared/branchTypes";
import "./AdminBranchSelector.css";

export interface BranchOption {
  id: string;
  name: string;
}

interface AdminBranchSelectorProps {
  userRole: string;
  userBranchName?: string | null;
  onBranchChange?: (branchId: string) => void;
}

export function AdminBranchSelector({ userRole, userBranchName, onBranchChange }: AdminBranchSelectorProps) {
  const [selectedBranch, setSelectedBranch] = useState("all");
  const isMaster = userRole === "president" || userRole === "super_admin";

  const unitsQuery = trpc.adminOps?.organizationUnits?.useQuery
    ? trpc.adminOps.organizationUnits.useQuery(undefined, { enabled: isMaster })
    : { data: [] };

  const units = (unitsQuery as { data?: Array<{ id: string; name: string; active?: number | boolean }> }).data ?? [];

  const branches = units.filter((u) => u.active === 1 || (u.active as unknown) === true);

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedBranch(val);
    onBranchChange?.(val);
  };

  if (!isMaster) {
    return (
      <div className="admin-branch-badge" title="소속 지점">
        <MapPin size={12} color="var(--admin-accent-text)" />
        <span>{userBranchName || BRANCH_UI_LABELS.unregistered}</span>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
      <Building2 size={13} color="var(--admin-accent-text)" />
      <select className="admin-branch-select" value={selectedBranch} onChange={handleChange} title="지점 선택">
        <option value="all">{BRANCH_UI_LABELS.all}</option>
        {branches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
      {branches.length === 0 && (
        <span className="admin-branch-empty-hint" style={{ fontSize: "var(--admin-fs-xs, 11px)", color: "var(--admin-text-muted)" }}>
          {BRANCH_UI_LABELS.emptyHint}
        </span>
      )}
    </div>
  );
}
