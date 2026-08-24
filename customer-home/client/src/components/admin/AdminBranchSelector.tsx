import { useState } from "react";
import { Building2, MapPin } from "lucide-react";
import "./AdminBranchSelector.css";

export interface BranchOption {
  id: string;
  name: string;
}

const DEFAULT_BRANCHES: BranchOption[] = [
  { id: "all", name: "전체 지점 통합" },
  { id: "gangnam", name: "강남 본점" },
  { id: "bundang", name: "분당 지점" },
  { id: "suwon", name: "수원 지점" },
  { id: "busan", name: "부산 지점" },
];

interface AdminBranchSelectorProps {
  userRole: string;
  userBranchName?: string | null;
  onBranchChange?: (branchId: string) => void;
}

export function AdminBranchSelector({ userRole, userBranchName, onBranchChange }: AdminBranchSelectorProps) {
  const [selectedBranch, setSelectedBranch] = useState("all");
  const isMaster = userRole === "president" || userRole === "developer" || userRole === "super_admin";

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedBranch(val);
    onBranchChange?.(val);
  };

  if (!isMaster) {
    return (
      <div className="admin-branch-badge">
        <MapPin size={12} color="#a25530" />
        <span>{userBranchName || "강남 본점"}</span>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
      <Building2 size={13} color="#a25530" />
      <select className="admin-branch-select" value={selectedBranch} onChange={handleChange}>
        {DEFAULT_BRANCHES.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
    </div>
  );
}
