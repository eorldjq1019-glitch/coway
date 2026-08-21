import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Copy, Eye, GripVertical, History, Plus, RotateCcw, Rocket, Save, Send, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { getCoverFrame } from "@/lib/coverMarkerPosition";
import {
  CatalogBreakpoint,
  CatalogProduct,
  CatalogSceneId,
  AdminCatalog,
  createCatalogProduct,
  getStoredCatalog,
  initialCatalog,
  saveStoredCatalog,
} from "@/lib/adminCatalog";
import { trpc } from "@/lib/trpc";
import "./AdminSceneEditor.css";
import AdminShell from "./AdminShell";

const breakpointLabels: Record<CatalogBreakpoint, string> = { desktop: "데스크톱", tablet: "태블릿", mobile: "모바일" };
const rentalTerms = ["3년", "5년", "7년", "9년"] as const;

function cloneCatalog(catalog: AdminCatalog): AdminCatalog {
  return JSON.parse(JSON.stringify(catalog)) as AdminCatalog;
}

export default function AdminSceneEditor() {
  const [catalog, setCatalog] = useState<AdminCatalog>(() => cloneCatalog(getStoredCatalog() ?? initialCatalog));
  const [sceneId, setSceneId] = useState<CatalogSceneId>("living");
  const [breakpoint, setBreakpoint] = useState<CatalogBreakpoint>("desktop");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [scheduleAt, setScheduleAt] = useState("");
  const [workflowStatus, setWorkflowStatus] = useState<"draft" | "review" | "published" | "rollback">("draft");
  const [changeHistory, setChangeHistory] = useState<Array<{ status: string; at: string; version: number }>>([]);
  const publishedCatalogRef = useRef<AdminCatalog | null>(getStoredCatalog() ?? null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [canvasImageSize, setCanvasImageSize] = useState({ width: 0, height: 0 });
  const saveSceneOrder = trpc.adminOps.saveSceneOrder.useMutation();
  const schedulePublication = trpc.adminOps.schedulePublication.useMutation({ onSuccess: () => { setSaved(true); window.setTimeout(() => setSaved(false), 2200); } });
  const tagsQuery = trpc.adminOps.tags.useQuery(undefined, { retry: false });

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
    setSelectedId(null);
  };

  const recordWorkflow = (status: "draft" | "review" | "published" | "rollback", version: number) => {
    setWorkflowStatus(status);
    setChangeHistory((current) => [{ status, version, at: new Date().toISOString() }, ...current].slice(0, 8));
  };

  const saveDraft = () => {
    const version = catalog.version + 1;
    saveStoredCatalog({ ...catalog, version });
    saveSceneOrder.mutate({ sceneId: scene.id, productIds: products.map((product) => product.id), status: "draft" });
    recordWorkflow("draft", version);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  };

  const requestReview = () => recordWorkflow("review", catalog.version);
  const schedulePublish = () => { if (!scheduleAt) return; schedulePublication.mutate({ sceneId: scene.id, productIds: products.map((product) => product.id), publishAt: new Date(scheduleAt).toISOString(), timezone: "Asia/Seoul" }); };
  const publishCatalog = () => {
    const version = catalog.version + 1;
    const published = { ...catalog, version };
    saveStoredCatalog(published);
    saveSceneOrder.mutate({ sceneId: scene.id, productIds: products.map((product) => product.id), status: "published" });
    publishedCatalogRef.current = cloneCatalog(published);
    recordWorkflow("published", version);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  };
  const rollbackCatalog = () => {
    if (!publishedCatalogRef.current) return;
    setCatalog(cloneCatalog(publishedCatalogRef.current));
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

  return (
    <AdminShell eyebrow="WORKSPACE" title="장면·제품 편집">
    <div className="admin-editor-shell">
      <header className="admin-editor-header">
        <div className="admin-editor-brand"><span className="admin-editor-mark">01</span><div><strong>RENTAL OPERATIONS</strong><small>문턱 너머의 하루 · Scene Composer</small></div></div>
        <div className="admin-editor-header-actions"><Badge variant="outline" className={`admin-workflow-badge status-${workflowStatus}`}><span /> {workflowStatus === "draft" ? "초안" : workflowStatus === "review" ? "검토 대기" : workflowStatus === "published" ? "게시됨" : "롤백됨"} · v{catalog.version}</Badge><details className="admin-history-popover"><summary><History size={15} /> 변경 이력</summary><div>{changeHistory.length ? changeHistory.map((item, index) => <p key={`${item.at}-${index}`}><strong>{item.status}</strong><span>v{item.version} · {new Date(item.at).toLocaleString("ko-KR")}</span></p>) : <p>이번 세션의 변경 이력이 없습니다.</p>}</div></details><Button variant="outline" onClick={openPreview}><Eye size={16} /> 사용자 화면 미리보기</Button><Button variant="outline" onClick={requestReview}><Send size={16} /> 검토 요청</Button><Button variant="outline" onClick={rollbackCatalog} disabled={!publishedCatalogRef.current}><RotateCcw size={16} /> 롤백</Button><Button onClick={publishCatalog}><Rocket size={16} /> 게시</Button><Button onClick={saveDraft}><Save size={16} /> {saved ? "저장됨" : "초안 저장"}</Button></div>
      </header>
      <div className="admin-schedule-bar"><span><strong>예약 게시</strong><small>지정 시간에 현재 장면 순서를 자동 게시합니다.</small></span><input type="datetime-local" value={scheduleAt} onChange={(event) => setScheduleAt(event.target.value)} aria-label="예약 게시 시간" /><Button variant="outline" onClick={schedulePublish} disabled={!scheduleAt || schedulePublication.isPending}> {schedulePublication.isPending ? "예약 중..." : "예약 등록"}</Button></div>

      <div className="admin-editor-body">
        <aside className="admin-scene-sidebar">
          <div className="admin-section-label">SCENE LIBRARY</div>
          <h1>장면 편집</h1>
          <p className="admin-muted">각 공간에 여러 제품을 연결하고 배경 위 설치 위치를 조정합니다.</p>
          <div className="admin-scene-list">
            {catalog.scenes.map((item) => <button key={item.id} className={cn("admin-scene-item", item.id === scene.id && "is-active")} onClick={() => { setSceneId(item.id); setSelectedId(null); }}><span>{item.number}</span><strong>{item.label}</strong><small>{catalog.products.filter((product) => product.sceneId === item.id && product.visible).length}개 제품</small></button>)}
          </div>
          <div className="admin-sidebar-note"><Check size={15} /><span>초안은 실제 사용자 화면에 자동 게시되지 않습니다.</span></div>
        </aside>

        <main className="admin-canvas-column">
          <div className="admin-canvas-toolbar"><div><span className="admin-section-label">{scene.number} / {scene.label}</span><strong>배경 위 마커 배치</strong></div><div className="admin-breakpoint-tabs">{(Object.keys(breakpointLabels) as CatalogBreakpoint[]).map((item) => <button key={item} className={item === breakpoint ? "is-active" : ""} onClick={() => setBreakpoint(item)}>{breakpointLabels[item]}</button>)}</div></div>
          <div className="admin-canvas-wrap">
            <div className="admin-canvas" ref={canvasRef} style={{ backgroundImage: `url(${scene.image})` }} onPointerMove={(event) => event.buttons === 1 && updatePositionFromPointer(event.clientX, event.clientY)} onPointerUp={(event) => selected && updatePositionFromPointer(event.clientX, event.clientY)}>
              <div className="admin-canvas-wash" />
              <div className="admin-marker-layer" style={{ left: `${canvasFrame.left}px`, top: `${canvasFrame.top}px`, width: `${canvasFrame.width}px`, height: `${canvasFrame.height}px` }}>{products.filter((product) => product.visible).map((product) => { const position = product.positions[breakpoint]; return <button key={product.id} className={cn("admin-marker", selected?.id === product.id && "is-selected")} style={{ left: `${position.left}%`, top: `${position.top}%` }} onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); setSelectedId(product.id); }} onPointerMove={(event) => event.buttons === 1 && updatePositionFromPointer(event.clientX, event.clientY)} onClick={() => setSelectedId(product.id)}><Plus size={18} /><span>{product.category}</span></button>; })}</div>
              {!products.length && <div className="admin-empty-canvas"><Plus size={24} /><strong>제품을 추가해 시작하세요</strong><span>오른쪽 패널에서 이 장면에 노출할 제품을 등록합니다.</span></div>}
              <div className="admin-canvas-guide"><span>드래그하여 위치 조정</span><i /></div>
            </div>
          </div>
          <div className="admin-canvas-footer"><span><GripVertical size={14} /> 선택한 제품의 마커를 드래그하면 {breakpointLabels[breakpoint]} 좌표가 저장됩니다.</span><span className="admin-coordinate-readout">{selected ? `X ${currentPosition.left.toFixed(1)}% · Y ${currentPosition.top.toFixed(1)}%` : "제품을 선택하세요"}</span></div>
        </main>

        <aside className="admin-product-panel">
          <div className="admin-panel-heading"><div><div className="admin-section-label">PRODUCTS IN SCENE</div><h2>{scene.label} 제품 <em>{products.length}</em></h2></div><Button size="icon" onClick={addProduct} aria-label="제품 추가"><Plus size={18} /></Button></div>
          <div className="admin-product-list">{products.map((product) => <button key={product.id} className={cn("admin-product-row", selected?.id === product.id && "is-selected")} onClick={() => setSelectedId(product.id)}><img src={product.image} alt="" /><span><strong>{product.name}</strong><small>{product.category} · 월 {product.monthlyFee.toLocaleString("ko-KR")}원</small></span><span className={cn("admin-visibility-dot", product.visible && "is-visible")} /></button>)}</div>
          {selected ? <div className="admin-product-form"><div className="admin-form-heading"><span>선택 제품 편집</span><div className="admin-form-actions"><button onClick={() => duplicateProduct(selected.id)} aria-label="제품 복제" title="같은 카테고리의 새 모델로 복제"><Copy size={15} /></button><button onClick={() => removeProduct(selected.id)} aria-label="제품 삭제"><Trash2 size={15} /></button></div></div><label>제품명<Input value={selected.name} onChange={(event) => updateProduct(selected.id, (product) => { product.name = event.target.value; })} /></label><label>카테고리<Input value={selected.category} onChange={(event) => updateProduct(selected.id, (product) => { product.category = event.target.value; })} /></label><label>모델명<Input value={selected.model} onChange={(event) => updateProduct(selected.id, (product) => { product.model = event.target.value; })} placeholder="제품 모델명" /></label><label>제조사 모델번호<Input value={selected.manufacturerModelNumber ?? ""} onChange={(event) => updateProduct(selected.id, (product) => { product.manufacturerModelNumber = event.target.value; })} placeholder="예: AP-1234" /></label><label>소비전력<div className="admin-power-input"><Input type="number" min={0} value={selected.powerValue ?? ""} onChange={(event) => updateProduct(selected.id, (product) => { product.powerValue = event.target.value === "" ? undefined : Number(event.target.value); product.powerConsumption = undefined; })} placeholder="예: 45" /><select aria-label="소비전력 단위" value={selected.powerUnit ?? "W"} onChange={(event) => updateProduct(selected.id, (product) => { product.powerUnit = event.target.value as "W" | "kWh/월" | "kWh/년"; product.powerConsumption = undefined; })}><option value="W">W</option><option value="kWh/월">kWh/월</option><option value="kWh/년">kWh/년</option></select></div><small>숫자와 단위를 분리해 입력하면 비교 정렬에 사용됩니다.</small></label><label>설치 조건<Input value={selected.installationConditions ?? ""} onChange={(event) => updateProduct(selected.id, (product) => { product.installationConditions = event.target.value; })} placeholder="예: 배수 호스 연결 필요" /></label><label>비교 카드 배지<select value={selected.badge ?? "없음"} onChange={(event) => updateProduct(selected.id, (product) => { product.badge = event.target.value === "없음" ? undefined : event.target.value as "추천" | "베스트"; })}><option value="없음">배지 없음</option><option value="추천">추천</option><option value="베스트">베스트</option></select></label><label>상세 설명<Input value={selected.description ?? ""} onChange={(event) => updateProduct(selected.id, (product) => { product.description = event.target.value; })} placeholder="사용자 상세 패널에 표시할 설명" /></label><div className="admin-tag-selector"><span>운영 태그</span><div>{(tagsQuery.data ?? []).filter((tag) => tag.active).map((tag) => <button type="button" key={tag.id} className={cn("admin-tag-option", selected.tags?.includes(tag.slug) && "is-selected")} onClick={() => updateProduct(selected.id, (product) => { const current = new Set(product.tags ?? []); if (current.has(tag.slug)) current.delete(tag.slug); else current.add(tag.slug); product.tags = Array.from(current); })}>{tag.label}</button>)}</div>{!tagsQuery.data?.length && <small>태그 사전에서 먼저 운영 태그를 등록하세요.</small>}</div><section className="admin-rental-plan-editor"><div className="admin-rental-plan-heading"><span>렌탈 기간별 월 요금</span><small>같은 카테고리의 여러 모델도 제품 추가로 등록할 수 있습니다.</small></div>{rentalTerms.map((term) => <label key={term}><span>{term}</span><Input type="number" min={0} value={selected.rentalPlans?.[term] ?? selected.monthlyFee} onChange={(event) => updateProduct(selected.id, (product) => { const rentalPlans = { ...(product.rentalPlans ?? {}), [term]: Number(event.target.value) }; product.rentalPlans = rentalPlans; if (term === "5년") product.monthlyFee = Number(event.target.value); })} /></label>)}</section><label className="admin-toggle-row"><span>사용자 화면 노출</span><button className={cn("admin-toggle", selected.visible && "is-on")} onClick={() => updateProduct(selected.id, (product) => { product.visible = !product.visible; })}><i /></button></label><Separator /><div className="admin-selected-hint"><Undo2 size={15} /><span>마커를 드래그하면 현재 {breakpointLabels[breakpoint]} 좌표에 반영됩니다.</span></div></div> : <div className="admin-no-selection"><Plus size={18} /><span>제품을 추가하거나 목록에서 선택하세요.</span></div>}
        </aside>
      </div>
    </div>
    </AdminShell>
  );
}
