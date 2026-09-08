import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AdminSceneEditorProductForm } from "@/components/admin/AdminSceneEditorProductForm";
import { AdminSceneEditorHeader } from "@/components/admin/AdminSceneEditorHeader";
import { AdminSceneEditorCanvas } from "@/components/admin/AdminSceneEditorCanvas";
import { AdminSceneAnchorEditor } from "@/components/admin/AdminSceneAnchorEditor";
import { useAdminSceneEditorState } from "@/components/admin/useAdminSceneEditorState";
import { useRunDuePublications } from "@/hooks/useRunDuePublications";
import { useI18n } from "@/lib/i18n/useI18n";
import { useProductImageFallback } from "@/hooks/useProductImageFallback";
import "./AdminSceneEditor.css";
import AdminShell from "./AdminShell";

export default function AdminSceneEditor() {
  const {
    catalog,
    sceneId,
    setSceneId,
    breakpoint,
    setBreakpoint,
    setSelectedId,
    saved,
    isSaving,
    scheduleAt,
    setScheduleAt,
    workflowStatus,
    changeHistory,
    publishedCatalogRef,
    canvasRef,
    canvasFrame,
    currentPosition,
    scene,
    products,
    selected,
    tagsQuery,
    schedulePublication,
    updateProduct,
    addProduct,
    duplicateProduct,
    removeProduct,
    saveDraft,
    requestReview,
    schedulePublish,
    publishCatalog,
    rollbackCatalog,
    openPreview,
    updatePositionFromPointer,
  } = useAdminSceneEditorState();
  const { t } = useI18n();
  // 고객 화면이 실제로 쓰는 것은 실사 앵커다. 구형 마커 편집은 뒤로 물린다.
  const [mode, setMode] = useState<"anchor" | "marker">("anchor");
  const { onError } = useProductImageFallback();
  const { isRunning: isRunningDue, runNow: runDueNow } = useRunDuePublications();

  const modeTabs = (
    <div className="admin-editor-mode-tabs">
      <button type="button" className={cn(mode === "anchor" && "is-active")} onClick={() => setMode("anchor")}>실사 배치</button>
      <button type="button" className={cn(mode === "marker" && "is-active")} onClick={() => setMode("marker")}>마커 배치(구)</button>
    </div>
  );

  // 실사 배치는 주거형 × 카테고리로 움직인다. 장면 목록·장면별 제품 패널·게시 워크플로는
  // 전부 구형 마커 편집기의 것이라 여기서는 띄우지 않는다.
  if (mode === "anchor") {
    return (
      <AdminShell eyebrow="WORKSPACE" title="실사 배치 편집">
        <div className="admin-anchor-shell">
          {modeTabs}
          <AdminSceneAnchorEditor />
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell eyebrow="WORKSPACE" title="장면·제품 편집">
      <div className="admin-editor-shell">
        <AdminSceneEditorHeader
          workflowStatus={workflowStatus}
          version={catalog.version}
          changeHistory={changeHistory}
          isSaving={isSaving}
          saved={saved}
          hasPublishedSnapshot={Boolean(publishedCatalogRef.current)}
          scheduleAt={scheduleAt}
          isSchedulePending={schedulePublication.isPending}
          onOpenPreview={openPreview}
          onRequestReview={requestReview}
          onRollback={rollbackCatalog}
          onPublish={publishCatalog}
          onSaveDraft={saveDraft}
          onScheduleChange={setScheduleAt}
          onScheduleSubmit={schedulePublish}
        />
        <div className="admin-editor-body">
          <aside className="admin-scene-sidebar">
            <div className="admin-section-label">SCENE LIBRARY</div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
              <h1 style={{ margin: 0 }}>장면 편집</h1>
              <Button
                variant="outline"
                size="sm"
                onClick={runDueNow}
                disabled={isRunningDue}
                style={{ fontSize: "11px", height: "28px", padding: "0 8px" }}
              >
                {t("admin.scene.runDue")}
              </Button>
            </div>
            {modeTabs}
            <p className="admin-muted">구형 마커 좌표입니다. 데스크톱 핫스팟 화면에만 쓰입니다.</p>
            <div className="admin-scene-list">
              {catalog.scenes.map((item) => (
                <button key={item.id} className={cn("admin-scene-item", item.id === scene.id && "is-active")} onClick={() => { setSceneId(item.id); setSelectedId(null); }}>
                  <span>{item.number}</span><strong>{item.label}</strong>
                  <small>{catalog.products.filter((product) => product.sceneId === item.id && product.visible).length}개 제품</small>
                </button>
              ))}
            </div>
            <div className="admin-sidebar-note"><Check size={15} /><span>초안은 실제 사용자 화면에 자동 게시되지 않습니다.</span></div>
          </aside>

          <AdminSceneEditorCanvas
            scene={scene}
            breakpoint={breakpoint}
            products={products}
            selected={selected}
            canvasRef={canvasRef}
            canvasFrame={canvasFrame}
            currentPosition={currentPosition}
            setBreakpoint={setBreakpoint}
            setSelectedId={setSelectedId}
            onPointerMove={updatePositionFromPointer}
          />

          <aside className="admin-product-panel">
            <div className="admin-panel-heading">
              <div><div className="admin-section-label">PRODUCTS IN SCENE</div><h2>{scene.label} 제품 <em>{products.length}</em></h2></div>
              <Button size="icon" onClick={addProduct} aria-label="제품 추가"><Plus size={18} /></Button>
            </div>
            <div className="admin-product-list">
              {products.map((product) => (
                <button key={product.id} className={cn("admin-product-row", selected?.id === product.id && "is-selected")} onClick={() => setSelectedId(product.id)}>
                  <img src={product.image} alt="" onError={onError(product.category || product.id)} /><span><strong>{product.name}</strong><small>{product.category} · 월 {product.monthlyFee.toLocaleString("ko-KR")}원</small></span>
                  <span className={cn("admin-visibility-dot", product.visible && "is-visible")} />
                </button>
              ))}
            </div>
            {selected ? (
              <AdminSceneEditorProductForm selected={selected} tagsQueryData={tagsQuery.data} breakpoint={breakpoint} updateProduct={updateProduct} duplicateProduct={duplicateProduct} removeProduct={removeProduct} />
            ) : (
              <div className="admin-no-selection"><Plus size={18} /><span>제품을 추가하거나 목록에서 선택하세요.</span></div>
            )}
          </aside>
        </div>
      </div>
    </AdminShell>
  );
}
