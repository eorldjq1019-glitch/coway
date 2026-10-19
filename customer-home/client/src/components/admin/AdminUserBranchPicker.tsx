import React, { useState, useEffect } from "react";
import { Building2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { canSetUserBranch } from "@/lib/adminUserPerms";
import { unitDisplayName } from "@shared/branchTypes";
import type { PublicUser } from "@/../../server/db/admin.users";

export interface BranchUnitItem {
  id: string;
  name: string;
  unitType?: string;
  code?: string;
  active?: number | boolean;
}

interface Props {
  user: PublicUser;
  currentUserRole?: string;
  orgUnits?: BranchUnitItem[];
  onSuccess?: () => void;
}

export function AdminUserBranchPicker(props: Props) {
  const isMaster = props.currentUserRole === "president" || props.currentUserRole === "super_admin";
  if (!isMaster) return null;
  if (!canSetUserBranch(props.currentUserRole, props.user.role)) return null;

  return <AdminUserBranchPickerBody {...props} />;
}

function AdminUserBranchPickerBody({
  user,
  orgUnits = [],
  onSuccess,
}: Props) {
  const utils = trpc.useUtils();
  const currentBranchId = user.branchId ?? "";
  const [selectedBranch, setSelectedBranch] = useState<string>(currentBranchId);

  useEffect(() => {
    setSelectedBranch(user.branchId ?? "");
  }, [user.branchId]);

  const activeUnits = orgUnits.filter((u) => u.active === 1 || u.active === true);
  const currentUnit = orgUnits.find((u) => u.id === user.branchId);
  const branchDisplayName = currentUnit ? unitDisplayName(currentUnit) : (user.branchId ?? "");

  const setUserBranch = trpc.admin.setUserBranch.useMutation({
    onSuccess: () => {
      utils.admin.listUsers.invalidate();
      toast.success("지점 배정이 변경되었습니다.");
      onSuccess?.();
    },
    onError: (err) => {
      toast.error(err.message || "지점 배정 실패");
    },
  });

  const handleApply = () => {
    const targetBranch = selectedBranch.trim() === "" ? null : selectedBranch;
    setUserBranch.mutate({
      openId: user.openId || user.id,
      branchId: targetBranch,
    });
  };

  const hasChanged = selectedBranch !== currentBranchId;

  return (
    <div className="admin-user-meta admin-user-branch-picker">
      <div className="admin-user-branch-info">
        <Building2 size={13} className="admin-user-branch-icon" />
        <span className="admin-user-branch-label">지점:</span>
        {branchDisplayName ? (
          <span className="admin-user-branch-name">{branchDisplayName}</span>
        ) : (
          <span className="admin-user-branch-unassigned">지점 미지정</span>
        )}
      </div>

      <div className="admin-user-branch-controls">
        <select
          className="admin-role-select admin-branch-select-input"
          value={selectedBranch}
          onChange={(e) => setSelectedBranch(e.target.value)}
          disabled={setUserBranch.isPending}
          title="배정할 지점 선택"
        >
          <option value="">(지점 해제 / 미지정)</option>
          {activeUnits.map((u) => (
            <option key={u.id} value={u.id}>
              {unitDisplayName(u)} {u.code ? `(${u.code})` : ""}
            </option>
          ))}
        </select>
        <Button
          size="sm"
          className="btn-approve-primary admin-branch-apply-btn"
          disabled={setUserBranch.isPending || !hasChanged}
          onClick={handleApply}
          style={{ height: "26px", fontSize: "11px" }}
        >
          <Check size={12} className="mr-1" />
          적용
        </Button>
      </div>
    </div>
  );
}

