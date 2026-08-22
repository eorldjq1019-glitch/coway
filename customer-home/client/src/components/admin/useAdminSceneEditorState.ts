import { useEffect, useMemo, useRef, useState } from "react";
import {
  CatalogBreakpoint,
  CatalogProduct,
  CatalogSceneId,
  AdminCatalog,
  createCatalogProduct,
  initialCatalog,
  saveStoredCatalog,
} from "@/lib/adminCatalog";
import { mapDbProductToCatalogProduct, mapCatalogProductToUpsertInput } from "@/lib/adminCatalogMappers";
import { getCoverFrame } from "@/lib/coverMarkerPosition";
import { trpc } from "@/lib/trpc";

function cloneCatalog(catalog: AdminCatalog): AdminCatalog {
  return JSON.parse(JSON.stringify(catalog)) as AdminCatalog;
}

export function useAdminSceneEditorState() {
  const [catalog, setCatalog] = useState<AdminCatalog>(() => ({ version: 1, savedAt: "", scenes: initialCatalog.scenes, products: [] }));
  const [sceneId, setSceneId] = useState<CatalogSceneId>("living");
  const [breakpoint, setBreakpoint] = useState<CatalogBreakpoint>("desktop");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deletedProductIds, setDeletedProductIds] = useState<string[]>([]);
  const [scheduleAt, setScheduleAt] = useState("");
  const [workflowStatus, setWorkflowStatus] = useState<"draft" | "review" | "published" | "rollback">("draft");
  const [changeHistory, setChangeHistory] = useState<Array<{ status: string; at: string; version: number }>>([]);
  const publishedCatalogRef = useRef<AdminCatalog | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [canvasImageSize, setCanvasImageSize] = useState({ width: 0, height: 0 });

  const adminListQuery = trpc.products.adminList.useQuery(undefined, { retry: false });
  const upsertProduct = trpc.products.upsert.useMutation();
  const deleteProduct = trpc.products.delete.useMutation();
  const saveSceneOrder = trpc.adminOps.saveSceneOrder.useMutation();
  const schedulePublication = trpc.adminOps.schedulePublication.useMutation({ onSuccess: () => { setSaved(true); window.setTimeout(() => setSaved(false), 2200); } });
  const tagsQuery = trpc.adminOps.tags.useQuery(undefined, { retry: false });
  const utils = trpc.useUtils();

  useEffect(() => {
    if (adminListQuery.data) {
      const dbProducts = adminListQuery.data.map(mapDbProductToCatalogProduct);
      setCatalog((prev) => ({ ...prev, products: dbProducts }));
      if (!publishedCatalogRef.current) {
        publishedCatalogRef.current = { version: 1, savedAt: "", scenes: initialCatalog.scenes, products: dbProducts };
      }
    }
  }, [adminListQuery.data]);

  const scene = catalog.scenes.find((item) => item.id === sceneId) ?? catalog.scenes[0];
  const products = useMemo(() => catalog.products.filter((product) => product.sceneId === scene.id), [catalog.products, scene.id]);
  const selected = products.find((product) => product.id === selectedId) ?? products[0] ?? null;
  const currentPosition = selected?.positions[breakpoint] ?? { left: 50, top: 50 };
  const canvasFrame = useMemo(() => getCoverFrame(canvasImageSize.width, canvasImageSize.height, canvasSize.width, canvasSize.height), [canvasImageSize.height, canvasImageSize.width, canvasSize.height, canvasSize.width]);

  useEffect(() => {
    const image = new Image();
    image.onload = () => setCanvasImageSize({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => setCanvasImageSize({ width: 0, height: 0 });
    image.src = scene.image;
  }, [scene.image]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const updateSize = () => setCanvasSize({ width: canvas.clientWidth, height: canvas.clientHeight });
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [scene.id]);

  const updateCatalog = (updater: (draft: AdminCatalog) => void) => {
    setCatalog((previous) => {
      const next = cloneCatalog(previous);
      updater(next);
      return next;
    });
    setSaved(false);
  };

  const updateProduct = (productId: string, updater: (product: CatalogProduct) => void) => {
    updateCatalog((draft) => {
      const product = draft.products.find((item) => item.id === productId);
      if (product) updater(product);
    });
  };

  const addProduct = () => {
    const next = createCatalogProduct(scene.id, products.length + 1);
    updateCatalog((draft) => draft.products.push(next));
    setSelectedId(next.id);
  };

  const duplicateProduct = (productId: string) => {
    const source = products.find((product) => product.id === productId);
    if (!source) return;
    const next = cloneCatalog(catalog);
    const copy = { ...source, id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name: `${source.name} · 신규 모델`, model: `${source.model} · Variant`, positions: { desktop: { left: Math.min(92, source.positions.desktop.left + 4), top: Math.min(92, source.positions.desktop.top + 4) }, tablet: { left: Math.min(92, source.positions.tablet.left + 4), top: Math.min(92, source.positions.tablet.top + 4) }, mobile: { left: Math.min(92, source.positions.mobile.left + 4), top: Math.min(92, source.positions.mobile.top + 4) } } };
    next.products.push(copy);
    setCatalog(next);
    setSelectedId(copy.id);
    setSaved(false);
  };

  const removeProduct = (productId: string) => {
    updateCatalog((draft) => {
      draft.products = draft.products.filter((product) => product.id !== productId);
    });
    setDeletedProductIds((prev) => [...prev, productId]);
    setSelectedId(null);
  };

  const recordWorkflow = (status: "draft" | "review" | "published" | "rollback", version: number) => {
    setWorkflowStatus(status);
    setChangeHistory((current) => [{ status, version, at: new Date().toISOString() }, ...current].slice(0, 8));
  };

  const saveDraft = async () => {
    setIsSaving(true);
    try {
      const version = catalog.version + 1;
      if (deletedProductIds.length > 0) {
        await Promise.all(deletedProductIds.map((id) => deleteProduct.mutateAsync({ id })));
        setDeletedProductIds([]);
      }
      await Promise.all(catalog.products.map((product, idx) => upsertProduct.mutateAsync(mapCatalogProductToUpsertInput(product, idx))));
      await saveSceneOrder.mutateAsync({ sceneId: scene.id, productIds: products.map((product) => product.id), status: "draft" });
      await utils.products.adminList.invalidate();
      await utils.products.published.invalidate();
      recordWorkflow("draft", version);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2200);
    } catch (err) {
      console.error("Failed to save draft:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const requestReview = () => recordWorkflow("review", catalog.version);
  const schedulePublish = () => { if (!scheduleAt) return; schedulePublication.mutate({ sceneId: scene.id, productIds: products.map((product) => product.id), publishAt: new Date(scheduleAt).toISOString(), timezone: "Asia/Seoul" }); };

  const publishCatalog = async () => {
    setIsSaving(true);
    try {
      const version = catalog.version + 1;
      if (deletedProductIds.length > 0) {
        await Promise.all(deletedProductIds.map((id) => deleteProduct.mutateAsync({ id })));
        setDeletedProductIds([]);
      }
      await Promise.all(catalog.products.map((product, idx) => upsertProduct.mutateAsync(mapCatalogProductToUpsertInput(product, idx))));
      await saveSceneOrder.mutateAsync({ sceneId: scene.id, productIds: products.map((product) => product.id), status: "published" });
      publishedCatalogRef.current = cloneCatalog({ ...catalog, version });
      await utils.products.adminList.invalidate();
      await utils.products.published.invalidate();
      recordWorkflow("published", version);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2200);
    } catch (err) {
      console.error("Failed to publish catalog:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const rollbackCatalog = () => {
    if (!publishedCatalogRef.current) return;
    const restored = cloneCatalog(publishedCatalogRef.current);
    setCatalog(restored);
    setDeletedProductIds((prev) => prev.filter((id) => !restored.products.some((p) => p.id === id)));
    recordWorkflow("rollback", publishedCatalogRef.current.version);
    setSaved(false);
  };

  const openPreview = () => {
    saveStoredCatalog(catalog);
    window.open(`/?scene=${scene.id}&adminPreview=1`, "_blank", "noopener,noreferrer");
  };

  const updatePositionFromPointer = (clientX: number, clientY: number) => {
    if (!selected || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const frame = getCoverFrame(canvasImageSize.width, canvasImageSize.height, rect.width, rect.height);
    const left = Math.min(98, Math.max(2, ((clientX - rect.left - frame.left) / frame.width) * 100));
    const top = Math.min(96, Math.max(4, ((clientY - rect.top - frame.top) / frame.height) * 100));
    updateProduct(selected.id, (product) => {
      product.positions[breakpoint] = { left: Number(left.toFixed(1)), top: Number(top.toFixed(1)) };
    });
  };

  return {
    catalog,
    sceneId,
    setSceneId,
    breakpoint,
    setBreakpoint,
    selectedId,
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
  };
}
