import { useState } from "react";
import { Building2, MapPin } from "lucide-react";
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

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedBranch(val);
    onBranchChange?.(val);
  };

  if (!isMaster) {
    return (
      <div className="admin-branch-badge" title="소속 지점">
        <MapPin size={12} color="#a25530" />
        <span>{userBranchName || "지점 데이터가 등록되지 않았습니다"}</span>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
      <Building2 size={13} color="#a25530" />
      <select className="admin-branch-select" value={selectedBranch} onChange={handleChange} title="지점 선택">
        <option value="all">전체 지점 통합</option>
      </select>
      <span className="admin-branch-empty-hint" style={{ fontSize: "11px", color: "var(--admin-text-muted, #5b6b60)" }}>
        (지점 데이터가 등록되지 않았습니다)
      </span>
    </div>
  );
}
