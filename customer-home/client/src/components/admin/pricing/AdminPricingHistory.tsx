import React, { useState } from "react";
import { Download, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useHomeProducts } from "@/hooks/useHomeProducts";
import { toast } from "sonner";
import { ymdKst } from "@shared/kst";
import { fmtKst } from "@/lib/adminDate";
import { ConfirmActionDialog } from "@/components/admin/ConfirmActionDialog";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";
import { PRICING_RULES_TEXT } from "@/lib/pricingRulesText";

export function AdminPricingHistory() {
  const [activeTab, setActiveTab] = useState<"rules" | "product">("rules");
  const [selectedProductId, setSelectedProductId] = useState<string>("");

  const { products } = useHomeProducts();
  const utils = trpc.useUtils();
  const [restoreTargetVersion, setRestoreTargetVersion] = useState<number | null>(null);
  const restoreMutation = trpc.pricingRollback.restoreProductPrice.useMutation();
  const rulesHistoryQuery = trpc.pricingRules.history.rules.useQuery();
  const productHistoryQuery = trpc.pricingRules.history.product.useQuery(
    { productId: selectedProductId },
    { enabled: Boolean(selectedProductId) }
  );

  const handleExportHistoryCsv = (items: any[], title: string) => {
    if (!items || items.length === 0) {
      toast.error("내보낼 이력 데이터가 없습니다.");
      return;
    }
    const headers = ["버전", "작성자", "비고", "생성일시"];
    const rows = items.map((it) => [
      it.version || "-",
      it.actor || "-",
      (it.note || "").replace(/,/g, " "),
      it.createdAt ? fmtKst(it.createdAt) : "-",
    ]);
    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const a = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(new Blob([csvContent], { type: "text/csv;charset=utf-8;" })),
      download: `coway_${title}_history_${ymdKst()}.csv`,
    });
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success("이력 CSV를 다운로드했습니다.");
  };

  const handleRestoreConfirm = async () => {
    if (restoreTargetVersion === null || !selectedProductId) return;
    try {
      const res = await restoreMutation.mutateAsync({
        productId: selectedProductId,
        version: restoreTargetVersion,
      });
      toast.success(PRICING_RULES_TEXT.restored(res.newVersion));
      setRestoreTargetVersion(null);
      void utils.pricingRules.history.product.invalidate({ productId: selectedProductId });
    } catch (e: any) {
      toast.error(e.message || PRICING_RULES_TEXT.restoreError);
    }
  };

  return (
    <div className="space-y-4">
      {/* 탭 전환 및 내보내기 */}
      <div className="flex flex-wrap gap-2 items-center justify-between border-b pb-2">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={activeTab === "rules" ? "default" : "outline"} onClick={() => setActiveTab("rules")} className="text-xs h-8">
            전역 가격 규칙 이력
          </Button>
          <Button size="sm" variant={activeTab === "product" ? "default" : "outline"} onClick={() => setActiveTab("product")} className="text-xs h-8">
            제품별 가격표 이력
          </Button>
        </div>
        <Button size="sm" variant="outline" className="text-xs h-8 gap-1" onClick={() =>
          handleExportHistoryCsv(
            activeTab === "rules" ? rulesHistoryQuery.data || [] : productHistoryQuery.data || [],
            activeTab === "rules" ? "global_rules" : `product_${selectedProductId}`
          )
        }>
          <Download size={13} />
          이력 CSV 추출
        </Button>
      </div>

      {/* 전역 규칙 이력 목록 */}
      {activeTab === "rules" && (
        <div className="space-y-2">
          {rulesHistoryQuery.isLoading && <div className="text-xs text-muted-foreground">이력 조회 중...</div>}
          {rulesHistoryQuery.data?.length === 0 && (
            <div className="text-xs text-muted-foreground py-4 text-center">기록된 이력이 없습니다.</div>
          )}
          {rulesHistoryQuery.data?.map((item: any) => (
            <div key={item.version} className="p-3 bg-muted/20 border rounded-lg flex items-center justify-between text-xs">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-foreground font-mono">v{item.version}</span>
                  <span className="text-muted-foreground">{item.note || "전역 가격 규칙 갱신"}</span>
                </div>
                <div className="text-[11px] text-muted-foreground">
                  수정자: <span className="font-medium text-foreground">{item.actor}</span> |{" "}
                  {item.createdAt ? fmtKst(item.createdAt) : ""}
                </div>
              </div>
              <ShieldCheck size={16} style={{ color: "var(--admin-accent-text)" }} />
            </div>
          ))}
        </div>
      )}

      {/* 제품별 가격표 이력 목록 */}
      {activeTab === "product" && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">제품 선택:</span>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="text-xs border rounded px-2 py-1 bg-background"
            >
              <option value="">제품을 선택하세요</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.id})
                </option>
              ))}
            </select>
          </div>

          {selectedProductId && productHistoryQuery.isLoading && (
            <div className="text-xs text-muted-foreground">제품 가격표 이력 조회 중...</div>
          )}

          {selectedProductId && productHistoryQuery.data?.length === 0 && (
            <div className="text-xs text-muted-foreground py-4 text-center">기록된 가격표 이력이 없습니다.</div>
          )}

          {selectedProductId &&
            productHistoryQuery.data?.map((item: any, idx: number) => (
              <div key={item.version} className="p-3 bg-muted/20 border rounded-lg space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-foreground font-mono">v{item.version}</span>
                    <span className="text-muted-foreground">수정자: {item.actor}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground">
                      {item.createdAt ? fmtKst(item.createdAt) : ""}
                    </span>
                    {idx > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-6 px-2 text-[11px]"
                        onClick={() => setRestoreTargetVersion(item.version)}
                      >
                        {PRICING_RULES_TEXT.restoreBtn}
                      </Button>
                    )}
                  </div>
                </div>
                {item.priceTable?.cells && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 pt-1 border-t text-[11px] font-mono">
                    {Object.entries(item.priceTable.cells).slice(0, 6).map(([cellKey, cellVal]: any) => (
                      <div key={cellKey} className="bg-background px-1.5 py-0.5 rounded border text-muted-foreground">
                        {cellKey}: <strong className="text-foreground">{cellVal?.monthlyFee?.toLocaleString()}원</strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
        </div>
      )}
      <ConfirmActionDialog
        open={restoreTargetVersion !== null}
        onOpenChange={(open) => {
          if (!open) setRestoreTargetVersion(null);
        }}
        {...(restoreTargetVersion !== null
          ? CONFIRM_TEXT.priceRestore(restoreTargetVersion)
          : { title: "", description: "", confirmLabel: "" })}
        cancelLabel={CONFIRM_TEXT.cancel}
        pending={restoreMutation.isPending}
        onConfirm={handleRestoreConfirm}
      />
    </div>
  );
}
