import { GripVertical, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CatalogBreakpoint, CatalogProduct, CatalogSceneId } from "@/lib/adminCatalog";

const breakpointLabels: Record<CatalogBreakpoint, string> = { desktop: "데스크톱", tablet: "태블릿", mobile: "모바일" };

interface Props {
  scene: { id: CatalogSceneId; label: string; number: string; image: string };
  breakpoint: CatalogBreakpoint;
  products: CatalogProduct[];
  selected: CatalogProduct | null;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  canvasFrame: { left: number; top: number; width: number; height: number };
  currentPosition: { left: number; top: number };
  setBreakpoint: (bp: CatalogBreakpoint) => void;
  setSelectedId: (id: string) => void;
  onPointerMove: (clientX: number, clientY: number) => void;
}

export function AdminSceneEditorCanvas({
  scene,
  breakpoint,
  products,
  selected,
  canvasRef,
  canvasFrame,
  currentPosition,
  setBreakpoint,
  setSelectedId,
  onPointerMove,
}: Props) {
  return (
    <main className="admin-canvas-column">
      <div className="admin-canvas-toolbar">
        <div>
          <span className="admin-section-label">{scene.number} / {scene.label}</span>
          <strong>배경 위 마커 배치</strong>
        </div>
        <div className="admin-breakpoint-tabs">
          {(Object.keys(breakpointLabels) as CatalogBreakpoint[]).map((item) => (
            <button key={item} className={item === breakpoint ? "is-active" : ""} onClick={() => setBreakpoint(item)}>
              {breakpointLabels[item]}
            </button>
          ))}
        </div>
      </div>
      <div className="admin-canvas-wrap">
        <div
          className="admin-canvas"
          ref={canvasRef}
          style={{ backgroundImage: `url(${scene.image})`, touchAction: "none", userSelect: "none" }}
          onPointerMove={(e) => (e.buttons === 1 || e.pointerType === "touch") && onPointerMove(e.clientX, e.clientY)}
          onPointerUp={(e) => selected && onPointerMove(e.clientX, e.clientY)}
        >
          <div className="admin-canvas-wash" />
          <div className="admin-marker-layer" style={{ left: `${canvasFrame.left}px`, top: `${canvasFrame.top}px`, width: `${canvasFrame.width}px`, height: `${canvasFrame.height}px` }}>
            {products.filter((p) => p.visible).map((product) => {
              const position = product.positions[breakpoint];
              return (
                <button
                  key={product.id}
                  type="button"
                  className={cn("admin-marker", selected?.id === product.id && "is-selected")}
                  style={{ left: `${position.left}%`, top: `${position.top}%`, touchAction: "none" }}
                  onPointerDown={(e) => {
                    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                    setSelectedId(product.id);
                  }}
                  onPointerMove={(e) => (e.buttons === 1 || e.pointerType === "touch") && onPointerMove(e.clientX, e.clientY)}
                  onClick={() => setSelectedId(product.id)}
                >
                  <Plus size={18} />
                  <span>{product.category}</span>
                </button>
              );
            })}
          </div>
          {!products.length && (
            <div className="admin-empty-canvas">
              <Plus size={24} />
              <strong>제품을 추가해 시작하세요</strong>
              <span>오른쪽 패널에서 이 장면에 노출할 제품을 등록합니다.</span>
            </div>
          )}
          <div className="admin-canvas-guide">
            <span>드래그하여 위치 조정</span>
            <i />
          </div>
        </div>
      </div>
      <div className="admin-canvas-footer">
        <span><GripVertical size={14} /> 선택한 제품의 마커를 드래그하면 {breakpointLabels[breakpoint]} 좌표가 저장됩니다.</span>
        <span className="admin-coordinate-readout">
          {selected ? `X ${currentPosition.left.toFixed(1)}% · Y ${currentPosition.top.toFixed(1)}%` : "제품을 선택하세요"}
        </span>
      </div>
    </main>
  );
}
