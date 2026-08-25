import { useEffect, useMemo, useRef, useState } from "react";
import {
  CatalogBreakpoint, CatalogProduct, CatalogSceneId, AdminCatalog,
  createCatalogProduct, initialCatalog, saveStoredCatalog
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
      if (!publishedCatalogRef.current) publishedCatalogRef.current = { version: 1, savedAt: "", scenes: initialCatalog.scenes, products: dbProducts };
    }
  }, [adminListQuery.data]);

  const scene = catalog.scenes.find((item) => item.id === sceneId) ?? catalog.scenes[0];
  const products = useMemo(() => catalog.products.filter((product) => product.sceneId === scene.id), [catalog.products, scene.id]);
  const selected = products.find((product) => product.id === selectedId) ?? products[0] ?? null;
  const currentPosition = selected?.positions[breakpoint] ?? { left: 50, top: 50 };
  const canvasFrame = useMemo(() => getCoverFrame(canvasImageSize.width, canvasImageSize.height, canvasSize.width, canvasSize.height), [canvasImageSize.height, canvasImageSize.width, canvasSize.height, canvasSize.width]);

  useEffect(() => {
    const image = new Image();
    image.src = scene.imageUrl;
    image.onload = () => setCanvasImageSize({ width: image.naturalWidth, height: image.naturalHeight });
  }, [scene.imageUrl]);

  useEffect(() => {
    const updateSize = () => { if (canvasRef.current) setCanvasSize({ width: canvasRef.current.clientWidth, height: canvasRef.current.clientHeight }); };
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  const recordWorkflow = (status: "draft" | "review" | "published" | "rollback", version: number) => {
    setWorkflowStatus(status);
    setChangeHistory((prev) => [{ status, at: new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }), version }, ...prev.slice(0, 7)]);
  };

  const updateProduct = (productId: string, updater: (product: CatalogProduct) => void) => {
    setCatalog((prev) => {
      const next = cloneCatalog(prev);
      const target = next.products.find((p) => p.id === productId);
      if (target) updater(target);
      return next;
    });
    setSaved(false);
  };

  const addProduct = () => {
    const nextProduct = createCatalogProduct(scene.id, catalog.products.length + 1);
    setCatalog((prev) => ({ ...prev, products: [...prev.products, nextProduct] }));
    setSelectedId(nextProduct.id);
    setSaved(false);
  };

  const duplicateProduct = (productId: string) => {
    const source = catalog.products.find((p) => p.id === productId);
    if (!source) return;
    const duplicated: CatalogProduct = { ...cloneCatalog({ version: 1, savedAt: "", scenes: [], products: [source] }).products[0], id: `${source.id}-copy-${Date.now()}`, name: `${source.name} (복사본)` };
    setCatalog((prev) => ({ ...prev, products: [...prev.products, duplicated] }));
    setSelectedId(duplicated.id);
    setSaved(false);
  };

  const removeProduct = (productId: string) => {
    setCatalog((prev) => ({ ...prev, products: prev.products.filter((p) => p.id !== productId) }));
    setDeletedProductIds((prev) => (prev.includes(productId) ? prev : [...prev, productId]));
    if (selectedId === productId) setSelectedId(null);
    setSaved(false);
  };

  const saveDraft = () => {
    const version = catalog.version + 1;
    saveStoredCatalog({ ...catalog, version });
    recordWorkflow("draft", version);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  };

  const requestReview = () => {
    const version = catalog.version + 1;
    saveStoredCatalog({ ...catalog, version });
    recordWorkflow("review", version);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  };

  const schedulePublish = () => {
    if (!scheduleAt) return;
    schedulePublication.mutate({ sceneId: scene.id, productIds: products.map((p) => p.id), publishAt: new Date(scheduleAt).toISOString(), timezone: "Asia/Seoul" });
  };

  const publishCatalog = async () => {
    try {
      setIsSaving(true);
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
    updateProduct(selected.id, (product) => { product.positions[breakpoint] = { left: Number(left.toFixed(1)), top: Number(top.toFixed(1)) }; });
  };

  return {
    catalog, sceneId, setSceneId, breakpoint, setBreakpoint, selectedId, setSelectedId, saved, isSaving,
    scheduleAt, setScheduleAt, workflowStatus, changeHistory, publishedCatalogRef, canvasRef, canvasFrame,
    currentPosition, scene, products, selected, tagsQuery, schedulePublication, updateProduct, addProduct,
    duplicateProduct, removeProduct, saveDraft, requestReview, schedulePublish, publishCatalog, rollbackCatalog,
    openPreview, updatePositionFromPointer,
  };
}
