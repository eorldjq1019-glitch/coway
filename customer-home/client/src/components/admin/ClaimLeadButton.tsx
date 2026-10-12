import React from "react";
import { UserCheck, Hand } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export interface ClaimLeadButtonProps {
  consultationId: string;
  assigneeId?: string | null;
  currentUserId?: string | null;
  onClaimed?: () => void;
}

export function ClaimLeadButton({
  consultationId,
  assigneeId,
  currentUserId,
  onClaimed,
}: ClaimLeadButtonProps) {
  const utils = trpc.useContext();
  const claimMutation = trpc.leadInbox.claimLead.useMutation({
    onSuccess: () => {
      toast.success("상담을 성공적으로 배정받았습니다.");
      utils.adminOps.consultationRequests.invalidate();
      utils.leadInbox.consultationRequestsSince.invalidate();
      utils.leadInbox.list.invalidate();
      onClaimed?.();
    },
    onError: (err) => {
      toast.error(err.message || "상담 선점에 실패했습니다.");
    },
  });

  const isAssignedToMe = Boolean(currentUserId && assigneeId === currentUserId);
  const isAssignedToOther = Boolean(assigneeId && (!currentUserId || assigneeId !== currentUserId));

  if (isAssignedToMe) {
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "4px",
          fontSize: "11px",
          fontWeight: 700,
          color: "var(--admin-success-text)",
          background: "rgba(16, 185, 129, 0.15)",
          padding: "2px 8px",
          borderRadius: "4px",
        }}
      >
        <UserCheck size={12} /> 내 상담
      </span>
    );
  }

  if (isAssignedToOther) {
    return null;
  }

  return (
    <button
      type="button"
      disabled={claimMutation.isPending}
      onClick={(e) => {
        e.stopPropagation();
        claimMutation.mutate({ id: consultationId });
      }}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "4px",
        fontSize: "11px",
        fontWeight: 700,
        color: "var(--admin-on-accent)",
        background: "var(--admin-success)",
        border: "none",
        padding: "3px 8px",
        borderRadius: "4px",
        cursor: claimMutation.isPending ? "wait" : "pointer",
      }}
    >
      <Hand size={11} /> {claimMutation.isPending ? "배정 중..." : "내가 받기"}
    </button>
  );
}
