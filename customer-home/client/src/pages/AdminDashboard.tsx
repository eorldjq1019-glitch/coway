import { useMemo, useState } from "react";
import { BarChart3, ImagePlus, LayoutDashboard, LogOut, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { firebaseAuth } from "@/lib/firebase";
import { initialCatalog } from "@/lib/adminCatalog";
import { trpc } from "@/lib/trpc";
import { AdminProtected } from "./AdminAuth";
import AdminShell from "./AdminShell";
import AdminBulkEditPanel from "./AdminBulkEditPanel";
import { downloadMarkerStats } from "@/lib/adminAnalyticsExport";
import AdminImageEditor from "./AdminImageEditor";
import "./AdminDashboard.css";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function DashboardContent() {
  const [assetType, setAssetType] = useState<"product" | "scene">("product");
  const [period, setPeriod] = useState<"day" | "week" | "month">("week");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState("all");
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const [entityId, setEntityId] = useState("air-purifier");
  const [notice, setNotice] = useState<string | null>(null);
  const [removeBackground, setRemoveBackground] = useState(true);
  const statsQuery = trpc.analytics.markerStats.useQuery({ period }, { retry: false });
  const assetsQuery = trpc.adminAssets.list.useQuery({}, { retry: false });
  const uploadMutation = trpc.adminAssets.upload.useMutation({ onSuccess: () => { assetsQuery.refetch(); setNotice("이미지를 업로드했습니다."); setToast({ message: "이미지를 저장했습니다.", tone: "success" }); }, onError: () => setToast({ message: "이미지를 저장하지 못했습니다.", tone: "error" }) });
  const productNames = useMemo(() => new Map(initialCatalog.products.map((product) => [product.id, product.name])), []);
  const sceneNames = useMemo<Map<string, string>>(() => new Map(initialCatalog.scenes.map((scene) => [scene.id, scene.label])), []);
  const stats = statsQuery.data ?? [];
  const categories = useMemo(() => Array.from(new Set(initialCatalog.products.map((product) => product.category))), []);
  const tags = useMemo(() => Array.from(new Set(initialCatalog.products.flatMap((product) => product.tags?.length ? product.tags : [product.category]))), []);
  const filteredStats = stats.filter((item) => { const product = initialCatalog.products.find((candidate) => candidate.id === item.productId); return (!product || categoryFilter === "all" || product.category === categoryFilter) && (!product || tagFilter === "all" || (product.tags?.length ? product.tags : [product.category]).includes(tagFilter)); });
  const totalClicks = filteredStats.reduce((sum, item) => sum + Number(item.clicks), 0);
  const topProduct = filteredStats[0];
  const [exporting, setExporting] = useState<"csv" | "xlsx" | null>(null);
  const [editingAsset, setEditingAsset] = useState<{ id: string; url: string; fileName: string; entityId: string; mimeType: string } | null>(null);
  const exportRows = filteredStats.map((item, index) => ({ rank: index + 1, product: productNames.get(item.productId) ?? item.productId, scene: sceneNames.get(item.sceneId) ?? item.sceneId, clicks: Number(item.clicks) }));
  const exportStats = async (format: "csv" | "xlsx") => { setExporting(format); await new Promise((resolve) => window.setTimeout(resolve, 120)); downloadMarkerStats(exportRows, format, period); setExporting(null); };
  const saveEditedAsset = (payload: { base64: string; fileName: string; mimeType: "image/png"; byteSize: number }) => { if (!editingAsset) return; uploadMutation.mutate({ assetType: "product", entityId: editingAsset.entityId, fileName: payload.fileName, mimeType: payload.mimeType, byteSize: payload.byteSize, base64: payload.base64, removeBackground: false }, { onSuccess: () => { setEditingAsset(null); assetsQuery.refetch(); setNotice("미세 편집한 이미지가 별도 자산으로 저장되었습니다."); setToast({ message: "미세 편집한 이미지를 저장했습니다.", tone: "success" }); }, onError: () => setToast({ message: "편집 이미지를 저장하지 못했습니다.", tone: "error" }) }); };

  const uploadFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/[.]?(jpeg|jpg|png|webp)$/i.test(file.name) || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setNotice("JPG, PNG, WEBP 이미지만 업로드할 수 있습니다."); return; }
    if (file.size > 8_000_000) { setNotice("이미지 크기는 8MB 이하로 제한됩니다."); return; }
      const base64 = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] ?? ""); reader.onerror = reject; reader.readAsDataURL(file); });
    uploadMutation.mutate({ assetType, entityId, fileName: file.name, mimeType: file.type as "image/jpeg" | "image/png" | "image/webp", byteSize: file.size, base64, removeBackground: assetType === "product" && removeBackground });
    event.target.value = "";
  };

  return <AdminShell eyebrow="WORKSPACE" title="운영 대시보드"><div className="admin-dashboard-shell"><header className="admin-dashboard-header"><div><div className="admin-section-label">RENTAL OPERATIONS</div><h1>운영 대시보드</h1><p>사용자 탐색 행동과 홈 투어 자산을 한 곳에서 관리합니다.</p></div><div className="admin-dashboard-actions"><Button variant="outline" onClick={() => window.location.href = "/admin/scenes"}>장면 편집기</Button><Button variant="ghost" onClick={() => firebaseAuth.signOut()}><LogOut size={15} /> 로그아웃</Button></div></header><div className="admin-ops-ribbon"><div><span className="admin-ribbon-kicker">PUBLISH STATUS</span><strong><i className="status-dot status-draft" /> 초안 작업 중</strong><small>마지막 저장 버전은 사용자 화면에 자동 게시되지 않습니다.</small></div><div><span className="admin-ribbon-kicker">AUTHORITY</span><strong><i className="status-dot status-live" /> Firebase 관리자 인증</strong><small>ID Token과 custom claim을 서버에서 검증합니다.</small></div><div><span className="admin-ribbon-kicker">OPERATIONS</span><strong><i className="status-dot status-live" /> 운영 시스템 정상</strong><small>이미지 자산·마커 이벤트 API 연결 상태</small></div></div><div className="admin-dashboard-grid"><section className="admin-stat-card admin-stat-primary"><div><span>전체 마커 클릭</span><strong>{totalClicks.toLocaleString("ko-KR")}</strong><small>누적 이벤트</small></div><BarChart3 size={28} /></section><section className="admin-stat-card"><span>가장 많이 탐색된 제품</span><strong>{topProduct ? productNames.get(topProduct.productId) ?? topProduct.productId : "아직 데이터 없음"}</strong><small>{topProduct ? `${Number(topProduct.clicks).toLocaleString("ko-KR")}회 클릭` : "사용자 화면에서 마커를 클릭하면 집계됩니다."}</small></section><section className="admin-stat-card"><span>활성 장면</span><strong>6</strong><small>외관 · 현관 · 거실 · 큰방 · 욕실 · 주방</small></section></div><AdminBulkEditPanel onToast={(message, tone = "success") => setToast({ message, tone })} /><div className="admin-dashboard-columns"><section className="admin-dashboard-panel"><div className="admin-panel-title"><div><div className="admin-section-label">MARKER PERFORMANCE</div><h2>제품별 마커 클릭</h2></div><div className="admin-panel-controls"><div className="admin-filter-actions"><Select value={categoryFilter} onValueChange={setCategoryFilter}><SelectTrigger><SelectValue placeholder="카테고리" /></SelectTrigger><SelectContent><SelectItem value="all">전체 카테고리</SelectItem>{categories.map((category) => <SelectItem value={category} key={category}>{category}</SelectItem>)}</SelectContent></Select><Select value={tagFilter} onValueChange={setTagFilter}><SelectTrigger><SelectValue placeholder="태그" /></SelectTrigger><SelectContent><SelectItem value="all">전체 태그</SelectItem>{tags.map((tag) => <SelectItem value={tag} key={tag}>{tag}</SelectItem>)}</SelectContent></Select></div><div className="admin-export-actions"><Button variant="outline" size="sm" onClick={() => exportStats("csv")} disabled={!stats.length || Boolean(exporting)}>{exporting === "csv" ? "생성 중..." : "CSV"}</Button><Button variant="outline" size="sm" onClick={() => exportStats("xlsx")} disabled={!stats.length || Boolean(exporting)}>{exporting === "xlsx" ? "생성 중..." : "Excel"}</Button></div><Select value={period} onValueChange={(value) => setPeriod(value as "day" | "week" | "month")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="day">최근 24시간</SelectItem><SelectItem value="week">최근 7일</SelectItem><SelectItem value="month">최근 30일</SelectItem></SelectContent></Select><span>{filteredStats.length}개 제품</span></div></div><div className="admin-stats-table">{filteredStats.length ? filteredStats.map((item) => <div className="admin-stat-row" key={`${item.sceneId}-${item.productId}`}><span className="admin-rank">{filteredStats.indexOf(item) + 1}</span><span className="admin-stat-name"><strong>{productNames.get(item.productId) ?? item.productId}</strong><small>{sceneNames.get(item.sceneId) ?? item.sceneId}</small></span><div className="admin-stat-bar"><i style={{ width: `${Math.max(4, Math.round(Number(item.clicks) / Number(filteredStats[0].clicks) * 100))}%` }} /></div><b>{Number(item.clicks).toLocaleString("ko-KR")}</b></div>) : <div className="admin-empty-dashboard"><BarChart3 size={21} /><strong>아직 클릭 데이터가 없습니다.</strong><span>사용자 화면에서 제품 마커를 클릭하면 이곳에 표시됩니다.</span></div>}</div></section><section className="admin-dashboard-panel"><div className="admin-panel-title"><div><div className="admin-section-label">MEDIA LIBRARY</div><h2>이미지 업로드</h2></div><ImagePlus size={20} /></div><div className="admin-upload-form"><label>자산 종류<Select value={assetType} onValueChange={(value) => setAssetType(value as "product" | "scene")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="product">제품 이미지</SelectItem><SelectItem value="scene">장면 배경</SelectItem></SelectContent></Select></label><label>연결 대상<Input value={entityId} onChange={(event) => setEntityId(event.target.value)} placeholder="product ID 또는 scene ID" /></label><label className="admin-upload-drop"><UploadCloud size={22} /><strong>{uploadMutation.isPending ? "업로드 중..." : "이미지 선택"}</strong><small>JPG · PNG · WEBP / 최대 8MB</small><input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadFile} disabled={uploadMutation.isPending} /></label>{assetType === "product" && <label className="admin-ai-toggle"><input type="checkbox" checked={removeBackground} onChange={(event) => setRemoveBackground(event.target.checked)} /><span><strong>AI 배경 자동 제거</strong><small>원본은 보존하고 투명 PNG 결과를 별도 저장합니다.</small></span></label>}{uploadMutation.isPending && <div className="admin-upload-progress" role="status"><div><span>업로드 처리 중</span><b>파일 검증 · 저장 · 자산 등록</b></div><i><em /></i></div>}{notice && <p className="admin-upload-notice">{notice}</p>}</div><div className="admin-assets-list">{(assetsQuery.data ?? []).slice(0, 6).map((asset) => <div className="admin-asset-row" key={asset.id}><img src={asset.url} alt="" /><span><strong>{asset.fileName}</strong><small>{asset.assetType} · {formatBytes(asset.byteSize)}</small></span>{asset.assetType === "product" && <Button variant="ghost" size="sm" onClick={() => setEditingAsset({ id: asset.id, url: asset.url, fileName: asset.fileName, entityId: asset.entityId, mimeType: asset.mimeType })}>편집</Button>}</div>)}{!assetsQuery.data?.length && <small className="admin-muted">아직 업로드된 자산이 없습니다.</small>}</div></section></div></div>{toast && <div className={`admin-toast admin-toast-${toast.tone}`} role="status"><span>{toast.tone === "success" ? "✓" : "!"}</span>{toast.message}<button onClick={() => setToast(null)} aria-label="알림 닫기">×</button></div>}{editingAsset && <AdminImageEditor asset={editingAsset} onClose={() => setEditingAsset(null)} onSave={saveEditedAsset} />}</AdminShell>;
}

export default function AdminDashboard() {
  return <AdminProtected><DashboardContent /></AdminProtected>;
}
