import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { formatKstDateTime } from "@/lib/rewardPanelLogic";

export function SettlementPolicyCard() {
  const utils = trpc.useUtils();
  const stateQuery = trpc.settlementPolicy.state.useQuery();
  const historyQuery = trpc.settlementPolicy.history.useQuery();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [targetMode, setTargetMode] = useState<"tier" | "product_category">("tier");
  const [reason, setReason] = useState("");

  const setModeMutation = trpc.settlementPolicy.setMode.useMutation({
    onSuccess: () => {
      const modeLabel = targetMode === "product_category" ? "제품군 단가 방식" : "정산 구간 방식";
      toast.success(`정산 정책이 '${modeLabel}'으로 변경되었습니다.`);
      utils.settlementPolicy.state.invalidate();
      utils.settlementPolicy.history.invalidate();
      setIsDialogOpen(false);
      setReason("");
    },
    onError: (err) => {
      toast.error(err.message || "정산 정책 변경에 실패했습니다.");
    },
  });

  const stateData = stateQuery.data;
  const isProductCategoryEnabled = Boolean((stateData as any)?.productCategoryEnabled);
  const historyList = historyQuery.data || [];

  function renderStatusText() {
    if (!stateData || stateData.state === "not_started") {
      return "아직 시작 안 함: 기존 구간 방식으로 계산 중";
    }
    if (stateData.state === "product_category") {
      return `제품군 단가 방식(${formatKstDateTime(stateData.effectiveAt)}부터)`;
    }
    return `정산 구간 방식(${formatKstDateTime(stateData.effectiveAt)}부터)`;
  }

  const handleOpenDialog = (mode: "tier" | "product_category") => {
    setTargetMode(mode);
    setReason("");
    setIsDialogOpen(true);
  };

  const handleConfirmSwitch = () => {
    const trimmed = reason.trim();
    if (trimmed.length < 5) {
      toast.error("사유를 5자 이상 입력해 주세요.");
      return;
    }
    setModeMutation.mutate({ mode: targetMode, reason: trimmed });
  };

  return (
    <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[var(--admin-text-main)]">정산 정책 원장</h3>
          <p className="text-xs text-[var(--admin-text-muted)] mt-1">
            현재 상태: <span className="font-semibold text-[var(--admin-text-main)]">{renderStatusText()}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!isProductCategoryEnabled}
            onClick={() => handleOpenDialog("product_category")}
            title={!isProductCategoryEnabled ? "정산 화면 통합이 끝나야 시작할 수 있습니다" : undefined}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--admin-card-border)] ${
              isProductCategoryEnabled
                ? "bg-[var(--admin-card)] text-[var(--admin-text-main)] hover:border-[var(--admin-accent)] cursor-pointer"
                : "bg-[var(--admin-bg)] text-[var(--admin-text-muted)] opacity-50 cursor-not-allowed"
            }`}
          >
            제품군 단가 시작
          </button>
          <button
            type="button"
            onClick={() => handleOpenDialog("tier")}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--admin-card-border)] bg-[var(--admin-card)] text-[var(--admin-text-main)] hover:border-[var(--admin-accent)] transition-all cursor-pointer"
          >
            정산 구간 방식으로 전환
          </button>
        </div>
      </div>

      {!isProductCategoryEnabled && (
        <p className="text-[11px] text-[var(--admin-text-muted)]">
          * 제품군 단가 방식은 정산 화면 통합이 완료된 후 시작할 수 있습니다 (현재 잠금 상태).
        </p>
      )}

      {isDialogOpen && (
        <div className="p-4 rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-bg)] space-y-3">
          <h4 className="text-xs font-bold text-[var(--admin-text-main)]">
            {targetMode === "product_category" ? "제품군 단가 방식 시작 확인" : "정산 구간 방식으로 전환 확인"}
          </h4>
          <p className="text-xs text-[var(--admin-text-muted)]">
            {targetMode === "product_category"
              ? "지금부터 승인되는 계약 건은 제품군 단가로 고정됩니다. 이미 승인된 건은 기존 방식 그대로입니다."
              : "정산 정책을 '정산 구간 방식'으로 전환합니다. 사유를 5자 이상 입력하세요."}
          </p>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="전환 사유를 5자 이상 입력하세요"
            className="w-full px-3 py-1.5 rounded border border-[var(--admin-card-border)] bg-[var(--admin-card)] text-xs text-[var(--admin-text-main)] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsDialogOpen(false)}
              className="px-3 py-1 rounded text-xs border border-[var(--admin-card-border)] bg-[var(--admin-card)] text-[var(--admin-text-muted)] cursor-pointer"
            >
              취소
            </button>
            <button
              type="button"
              disabled={reason.trim().length < 5 || setModeMutation.isPending}
              onClick={handleConfirmSwitch}
              className="px-3 py-1 rounded text-xs font-bold border border-[var(--admin-card-border)] bg-[var(--admin-card)] text-[var(--admin-accent-text)] disabled:opacity-50 cursor-pointer"
            >
              {setModeMutation.isPending ? "처리 중..." : (targetMode === "product_category" ? "시작하기" : "전환하기")}
            </button>
          </div>
        </div>
      )}

      <div className="pt-2 border-t border-[var(--admin-card-border)]">
        <h4 className="text-xs font-bold text-[var(--admin-text-main)] mb-2">변경 이력</h4>
        {historyList.length === 0 ? (
          <p className="text-xs text-[var(--admin-text-muted)]">변경 이력이 없습니다.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[var(--admin-card-border)] text-[var(--admin-text-muted)]">
                  <th className="py-2 px-2">시각(KST)</th>
                  <th className="py-2 px-2">방식</th>
                  <th className="py-2 px-2">바꾼 사람</th>
                  <th className="py-2 px-2">사유</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-card-border)]">
                {historyList.map((item) => (
                  <tr key={item.version}>
                    <td className="py-2 px-2 text-[var(--admin-text-muted)]">{formatKstDateTime(item.effectiveAt)}</td>
                    <td className="py-2 px-2 text-[var(--admin-text-main)] font-medium">
                      {item.mode === "product_category" ? "제품군 단가" : "정산 구간"}
                    </td>
                    <td className="py-2 px-2 text-[var(--admin-text-muted)]">{item.setBy}</td>
                    <td className="py-2 px-2 text-[var(--admin-text-muted)]">{item.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
