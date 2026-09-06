import { useState } from "react";
import { Boxes, Truck, AlertTriangle, CheckCircle2, Clock, Plus, PackageCheck } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import AdminShell from "./AdminShell";
import "./AdminInventoryScm.css";

export default function AdminInventoryScm() {
  const invQuery = trpc.inventoryScm.listInventories.useQuery();
  const dispQuery = trpc.inventoryScm.listDispatches.useQuery();
  const reorderMutation = trpc.inventoryScm.requestReorder.useMutation({
    onSuccess: (data) => toast.success(data.message),
  });

  const inventories = invQuery.data || [];
  const dispatches = dispQuery.data || [];

  const handleReorder = (productId: string) => {
    reorderMutation.mutate({ productId, quantity: 10 });
  };

  return (
    <AdminShell
      title="지점 가전 실물 재고 & 설치 출동 배차"
      eyebrow="COWAY SCM & INSTALLATION DISPATCH HUB"
    >
      <div className="scm-dashboard-shell">
        <div style={{ padding: "12px 16px", background: "#fef3c7", border: "1px solid #fde68a", borderRadius: "8px", color: "#92400e", marginBottom: "16px", fontSize: "13px", fontWeight: 600 }}>
          ⚠️ 현재 가전 실물 재고 및 설치 기사 출동 배차 기능은 실데이터 연동 준비 중입니다.
        </div>
        {/* 1. 지점 8대 가전 실물 재고 현황 */}
        <section className="scm-panel">
          <div className="panel-title-row">
            <h3><Boxes size={18} /> 지점 창고 가전 실물 재고 현황</h3>
            <span className="stock-summary-pill">
              당일 즉시 설치 가능: <b>{inventories.reduce((acc, i) => acc + i.availableStock, 0)} 대</b>
            </span>
          </div>

          <div className="inventory-cards-grid">
            {inventories.map((item) => (
              <div key={item.productId} className={`inv-card ${item.needsReorder ? "needs-reorder" : ""}`}>
                <div className="inv-card-header">
                  <h4>{item.productName}</h4>
                  {item.needsReorder && (
                    <span className="reorder-badge"><AlertTriangle size={11} /> 재고 부족</span>
                  )}
                </div>

                <div className="inv-stock-row">
                  <div className="stock-box">
                    <span>총 보유 재고</span>
                    <strong>{item.totalStock}</strong>
                  </div>
                  <div className="stock-box">
                    <span>출고 대기</span>
                    <strong style={{ color: "#fbbf24" }}>{item.allocatedStock}</strong>
                  </div>
                  <div className="stock-box highlight">
                    <span>당일 설치 가능</span>
                    <strong style={{ color: "#34d399" }}>{item.availableStock}</strong>
                  </div>
                </div>

                {item.needsReorder && (
                  <button
                    className="reorder-trigger-btn"
                    disabled={reorderMutation.isPending}
                    onClick={() => handleReorder(item.productId)}
                  >
                    <Plus size={13} /> 본사 긴급 입고 요청 (+10대)
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* 2. 기사님 방문 설치 / 출동 배차 관제 */}
        <section className="scm-panel">
          <div className="panel-title-row">
            <h3><Truck size={18} /> 기사님 방문 설치 & 출동 배차 관제</h3>
            <span className="live-pill">실시간 GPS 연동</span>
          </div>

          <div className="dispatch-list">
            {dispatches.map((disp) => (
              <div key={disp.id} className="dispatch-item">
                <div className="disp-left">
                  <div className="disp-status-icon">
                    {disp.status === "COMPLETED" ? <CheckCircle2 size={16} color="#10b981" /> : <Clock size={16} color="#34d399" />}
                  </div>
                  <div>
                    <strong>{disp.customerName} ({disp.productName})</strong>
                    <p>{disp.address}</p>
                  </div>
                </div>

                <div className="disp-right">
                  <span className="engineer-tag">담당: {disp.engineerName}</span>
                  <span className={`status-tag ${disp.status.toLowerCase()}`}>
                    {disp.status === "EN_ROUTE" ? "🚗 출동 중" : disp.status === "ASSIGNED" ? "📋 배차 완료" : "✅ 설치 완료"}
                  </span>
                  <small>{disp.dispatchTime}</small>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
