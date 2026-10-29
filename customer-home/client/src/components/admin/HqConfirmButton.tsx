import React, { useState, useRef } from "react";
import { CheckCircle2, AlertTriangle } from "lucide-react";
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
  const [ackChecked, setAckChecked] = useState(false);

  const reconQuery = trpc.partnerSettlement.hqReconciliation.useQuery(
    { yearMonth },
    { enabled: isPresidentOrDev && !!yearMonth }
  );

  const confirmMutation = trpc.partnerSettlement.confirmHq.useMutation();

  if (!isPresidentOrDev) {
    return null;
  }

  const recon = reconQuery?.data;
  const onlyHq = recon?.onlyHqCount ?? 0;
  const onlyOurs = recon?.onlyOursCount ?? 0;
  const hasMismatch = onlyHq + onlyOurs > 0;

  const handleConfirm = () => {
    const ok = window.confirm("확정하면 이 달 지급 대상이 고정됩니다");
    if (!ok) return;

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `confirm-${Date.now()}-${Math.random()}`;
    }

    confirmMutation.mutate(
      {
        yearMonth,
        idempotencyKey: idempotencyKeyRef.current,
        ...(hasMismatch ? { acknowledgeMismatch: ackChecked } : {}),
      },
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

  const isButtonDisabled = confirmMutation.isPending || confirmed || (hasMismatch && !ackChecked);

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 max-w-full">
      {hasMismatch && !confirmed && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-amber-700 bg-amber-50 px-2 py-1 rounded border border-amber-200">
          <AlertTriangle size={13} className="shrink-0 text-amber-600" />
          <span className="break-keep font-medium">
            본사에만 {onlyHq}건 · 우리에만 {onlyOurs}건
          </span>
          <label className="flex items-center gap-1 cursor-pointer ml-1 select-none text-neutral-800">
            <input
              type="checkbox"
              id={`ack-mismatch-${yearMonth}`}
              checked={ackChecked}
              onChange={(e) => setAckChecked(e.target.checked)}
              className="rounded border-neutral-300 text-amber-600 focus:ring-amber-500 h-3.5 w-3.5"
            />
            <span className="break-keep">미일치 건을 확인했습니다</span>
          </label>
        </div>
      )}
      <Button
        size="sm"
        variant="default"
        onClick={handleConfirm}
        disabled={isButtonDisabled}
        className="bg-[var(--admin-accent)] hover:opacity-90 text-[var(--admin-on-accent)] flex items-center gap-1.5 shrink-0"
      >
        <CheckCircle2 size={13} />
        {confirmMutation.isPending ? "확정 중..." : confirmed ? "확정 완료" : "이 달 정산 확정"}
      </Button>
    </div>
  );
}
