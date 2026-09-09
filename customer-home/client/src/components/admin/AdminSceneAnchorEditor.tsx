import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { HOUSING_IDS, pointerToAnchor, type SceneAnchor } from "@shared/sceneAnchorTypes";
import { ROOM_ANCHORS } from "@/components/home/1an/roomAnchors";
import { resolveRoomBackground } from "@/components/home/1an/realsceneTypes";
import { pickProductImage, loadCategoryManifest } from "@/lib/randomProductImage";
import { imageUrl } from "@/lib/productImageUrl";
import { AdminSceneCategoryList } from "./AdminSceneCategoryList";
import { AdminScenePlacementPanel } from "./AdminScenePlacementPanel";
import type { DbCatalogProduct } from "../../../../server/db/catalogTypes";
import "./AdminSceneAnchorEditor.css";

export function AdminSceneAnchorEditor() {
  const [housing, setHousing] = useState<string>(HOUSING_IDS[0]);
  const [slug, setSlug] = useState<string>("purifier");
  const [anchorDraft, setAnchorDraft] = useState<SceneAnchor | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<DbCatalogProduct | null>(null);
  const [productScaleDraft, setProductScaleDraft] = useState<number | null>(null);
  const [imgError, setImgError] = useState(false);
  const [manifestTick, setManifestTick] = useState(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const utils = trpc.useUtils();

  const savedAnchors = trpc.sceneAnchors.list.useQuery(undefined, { staleTime: 10_000 });

  const saveAnchorMutation = trpc.sceneAnchors.save.useMutation({
    onSuccess: async () => {
      toast.success("앵커를 저장했습니다. 고객 화면에 바로 반영됩니다.");
      await utils.sceneAnchors.list.invalidate();
      setAnchorDraft(null);
    },
    onError: (e) => toast.error(e.message || "앵커 저장 실패"),
  });

  const saveScaleMutation = trpc.sceneAnchors.saveProductScale.useMutation({
    onSuccess: async () => {
      toast.success("제품 크기 배율을 저장했습니다.");
      await utils.products.adminList.invalidate();
      setProductScaleDraft(null);
    },
    onError: (e) => toast.error(e.message || "제품 크기 저장 실패"),
  });

  useEffect(() => {
    let alive = true;
    loadCategoryManifest(slug.replace(/-stand$/, "")).then(() => {
      if (alive) setManifestTick((n) => n + 1);
    });
    return () => { alive = false; };
  }, [slug]);

  const savedMap = useMemo(
    () => new Map((savedAnchors.data ?? []).map((a) => [a.key, a])),
    [savedAnchors.data],
  );

  const savedKeys = useMemo(
    () => new Set((savedAnchors.data ?? []).map((a) => a.key)),
    [savedAnchors.data],
  );

  const key = `${housing}-${slug}`;
  const storedAnchor = savedMap.get(key);
  const anchor: SceneAnchor = anchorDraft ?? (storedAnchor
    ? { bottomY: storedAnchor.bottomY, centerX: storedAnchor.centerX, widthPct: storedAnchor.widthPct }
    : ROOM_ANCHORS[key] ?? { bottomY: 80, centerX: 50, widthPct: 28 });

  const background = resolveRoomBackground(housing, slug, slug);

  const { nukkiUrl, isFallback } = useMemo(() => {
    setImgError(false);
    const cleanSlug = slug.replace(/-stand$/, "");
    if (selectedProduct) {
      const specific = pickProductImage(cleanSlug, { modelCode: selectedProduct.model, size: "full" });
      if (specific?.full) {
        return { nukkiUrl: imageUrl(specific.full, "full"), isFallback: false };
      }
    }
    const fallback = pickProductImage(cleanSlug, { size: "full" });
    return {
      nukkiUrl: fallback?.full ? imageUrl(fallback.full, "full") : "",
      isFallback: Boolean(selectedProduct && fallback?.full),
    };
  }, [slug, selectedProduct, manifestTick]);

  const currentScale = productScaleDraft ?? selectedProduct?.sizeScale ?? 1.0;

  const moveTo = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    setAnchorDraft({ ...anchor, ...pointerToAnchor(clientX, clientY, rect) });
  };

  const handleSelectSlug = (nextSlug: string) => {
    setSlug(nextSlug);
    setAnchorDraft(null);
    setSelectedProduct(null);
    setProductScaleDraft(null);
  };

  const handleSelectHousing = (nextHousing: string) => {
    setHousing(nextHousing);
    setAnchorDraft(null);
  };

  return (
    <div className="anchor-workbench">
      <AdminSceneCategoryList
        housing={housing}
        onSelectHousing={handleSelectHousing}
        selectedSlug={slug}
        onSelectSlug={handleSelectSlug}
        savedKeys={savedKeys}
      />

      <section className="anchor-stage-column">
        <div className="anchor-stage-toolbar">
          <span className="anchor-stage-title">실사 배치 프리뷰</span>
          <span className="anchor-stage-badge">{housing} · {slug}</span>
        </div>
        <div
          ref={stageRef}
          className="anchor-stage"
          style={{ backgroundImage: `url(${background.src})` }}
          onPointerDown={(e) => { draggingRef.current = true; moveTo(e.clientX, e.clientY); }}
          onPointerMove={(e) => { if (draggingRef.current) moveTo(e.clientX, e.clientY); }}
          onPointerUp={() => { draggingRef.current = false; }}
          onPointerLeave={() => { draggingRef.current = false; }}
        >
          <div
            className="anchor-product"
            style={{
              left: `${anchor.centerX}%`,
              bottom: `${100 - anchor.bottomY}%`,
              width: `${Math.min(100, anchor.widthPct * currentScale)}%`,
            }}
          >
            {nukkiUrl && !imgError ? (
              <img src={nukkiUrl} alt="" draggable={false} onError={() => setImgError(true)} />
            ) : (
              <div className="anchor-product-error">이미지를 불러오지 못했습니다</div>
            )}
          </div>
          <div className="anchor-floor-line" style={{ top: `${anchor.bottomY}%` }} />
        </div>
        <div className="anchor-stage-footer">
          <span>좌표: X {anchor.centerX}% / 바닥 Y {anchor.bottomY}% / 폭 {anchor.widthPct}%</span>
          <span>배율: {currentScale.toFixed(2)}x</span>
        </div>
      </section>

      <AdminScenePlacementPanel
        housing={housing}
        slug={slug}
        anchor={anchor}
        onUpdateAnchor={(patch) => setAnchorDraft({ ...anchor, ...patch })}
        onResetAnchor={() => setAnchorDraft(null)}
        hasAnchorDraft={Boolean(anchorDraft)}
        onSaveAnchor={() => anchorDraft && saveAnchorMutation.mutate({ key, anchor: anchorDraft })}
        isAnchorSaving={saveAnchorMutation.isPending}
        isAnchorStored={Boolean(storedAnchor)}
        selectedProduct={selectedProduct}
        onSelectProduct={(prod) => { setSelectedProduct(prod); setProductScaleDraft(null); }}
        productScale={currentScale}
        onUpdateProductScale={setProductScaleDraft}
        hasScaleDraft={productScaleDraft !== null}
        onSaveProductScale={() => selectedProduct && saveScaleMutation.mutate({ productId: selectedProduct.id, sizeScale: currentScale })}
        isScaleSaving={saveScaleMutation.isPending}
        isFallbackImage={isFallback}
      />
    </div>
  );
}
