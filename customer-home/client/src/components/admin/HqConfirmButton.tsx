import React, { useState, useRef } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { ROLE_RANK, normalizeRole, type UserRole } from "@shared/roles";

interface HqConfirmButtonProps {
  yearMonth: string;
  onSuccess?: () => void;
}

export function HqConfirmButton({ yearMonth, onSuccess }: HqConfirmButtonProps) {
  const meQuery = trpc.admin.me.useQuery(undefined, { retry: false });
  const role = normalizeRole(meQuery.data?.role);
  const userRank = ROLE_RANK[role as UserRole] ?? 0;
  const isPresidentOrDev = userRank >= (ROLE_RANK.president ?? 4);

  const idempotencyKeyRef = useRef<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const confirmMutation = trpc.partnerSettlement.confirmHq.useMutation();

  if (!isPresidentOrDev) {
    return null;
  }

  const handleConfirm = () => {
    const ok = window.confirm("확정하면 이 달 지급 대상이 고정됩니다");
    if (!ok) return;

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `confirm-${Date.now()}-${Math.random()}`;
    }

    confirmMutation.mutate(
      { yearMonth, idempotencyKey: idempotencyKeyRef.current },
      {
        onSuccess: () => {
          toast.success("확정했습니다");
          setConfirmed(true);
          onSuccess?.();
        },
        onError: (err) => {
          toast.error(err.message || "확정 처리에 실패했습니다.");
        },
      }
    );
  };

  return (
    <Button
      size="sm"
      variant="default"
      onClick={handleConfirm}
      disabled={confirmMutation.isPending || confirmed}
      className="bg-[var(--admin-accent)] hover:opacity-90 text-[var(--admin-on-accent)] flex items-center gap-1.5"
    >
      <CheckCircle2 size={13} />
      {confirmMutation.isPending ? "확정 중..." : confirmed ? "확정 완료" : "이 달 정산 확정"}
    </Button>
  );
}
