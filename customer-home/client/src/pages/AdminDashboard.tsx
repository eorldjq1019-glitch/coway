import { useMemo, useState } from "react";
import { BarChart3, ImagePlus, LayoutDashboard, LogOut, UploadCloud, Users, PhoneCall, Sparkles, ArrowRight } from "lucide-react";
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
  const requestsQuery = trpc.adminOps.consultationRequests.useQuery(undefined, { retry: false });
  const usersQuery = trpc.admin.listUsers.useQuery(undefined, { retry: false });

  const uploadMutation = trpc.adminAssets.upload.useMutation({
    onSuccess: () => {
      assetsQuery.refetch();
      setNotice("이미지를 업로드했습니다.");
      setToast({ message: "이미지를 저장했습니다.", tone: "success" });
    },
    onError: () => setToast({ message: "이미지를 저장하지 못했습니다.", tone: "error" }),
  });

  const productNames = useMemo(() => new Map(initialCatalog.products.map((product) => [product.id, product.name])), []);
  const sceneNames = useMemo<Map<string, string>>(() => new Map(initialCatalog.scenes.map((scene) => [scene.id, scene.label])), []);
  const stats = statsQuery.data ?? [];
  const categories = useMemo(() => Array.from(new Set(initialCatalog.products.map((product) => product.category))), []);
  const tags = useMemo(() => Array.from(new Set(initialCatalog.products.flatMap((product) => product.tags?.length ? product.tags : [product.category]))), []);
  const filteredStats = stats.filter((item) => {
    const product = initialCatalog.products.find((candidate) => candidate.id === item.productId);
    return (!product || categoryFilter === "all" || product.category === categoryFilter) && (!product || tagFilter === "all" || (product.tags?.length ? product.tags : [product.category]).includes(tagFilter));
  });

  const totalClicks = filteredStats.reduce((sum, item) => sum + Number(item.clicks), 0);
  const topProduct = filteredStats[0];
  const [exporting, setExporting] = useState<"csv" | "xlsx" | null>(null);
  const [editingAsset, setEditingAsset] = useState<{ id: string; url: string; fileName: string; entityId: string; mimeType: string } | null>(null);

  const totalLeads = requestsQuery.data?.length ?? 0;
  const pendingLeads = (requestsQuery.data ?? []).filter((r) => r.leadStage === "lead_received" || !r.assigneeId).length;
  const pendingUsers = (usersQuery.data ?? []).filter((u) => u.role === "pending").length;

  const exportRows = filteredStats.map((item, index) => ({ rank: index + 1, product: productNames.get(item.productId) ?? item.productId, scene: sceneNames.get(item.sceneId) ?? item.sceneId, clicks: Number(item.clicks) }));
  const exportStats = async (format: "csv" | "xlsx") => {
    setExporting(format);
    await new Promise((resolve) => window.setTimeout(resolve, 120));
    downloadMarkerStats(exportRows, format, period);
    setExporting(null);
  };

  const uploadFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/[.]?(jpeg|jpg|png|webp)$/i.test(file.name) || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setNotice("JPG, PNG, WEBP 이미지만 업로드할 수 있습니다."); return; }
    if (file.size > 8_000_000) { setNotice("이미지 크기는 8MB 이하로 제한됩니다."); return; }
    const base64 = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] ?? ""); reader.onerror = reject; reader.readAsDataURL(file); });
    uploadMutation.mutate({ assetType, entityId, fileName: file.name, mimeType: file.type as "image/jpeg" | "image/png" | "image/webp", byteSize: file.size, base64, removeBackground: assetType === "product" && removeBackground });
    event.target.value = "";
  };

  return (
    <AdminShell eyebrow="WORKSPACE" title="운영 대시보드">
      <div className="admin-dashboard-shell">
        <header className="admin-dashboard-header">
          <div>
            <div className="admin-section-label">RENTAL OPERATIONS</div>
            <h1>지점 운영 대시보드</h1>
            <p>오늘의 실시간 상담 현황과 카탈로그 탐색 지표를 한눈에 관리합니다.</p>
          </div>
          <div className="admin-dashboard-actions">
            <Button variant="outline" onClick={() => window.location.href = "/admin/customers"}>
              <PhoneCall size={14} className="mr-1" /> 상담 고객 DB
            </Button>
            <Button variant="outline" onClick={() => window.location.href = "/admin/products"}>
              제품 카탈로그
            </Button>
          </div>
        </header>

        {/* 오늘의 실무 퀵브리핑 */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px", marginBottom: "16px" }}>
          <div style={{ background: "#fff", padding: "16px", borderRadius: "8px", border: "1px solid #e8dfd5", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }} onClick={() => window.location.href = "/admin/customers"}>
            <div>
              <span style={{ fontSize: "11px", color: "#8c796d", fontWeight: 700 }}>오늘 처리 대기 상담</span>
              <div style={{ fontSize: "20px", fontWeight: 800, color: "#a25530" }}>{pendingLeads}건</div>
            </div>
            <PhoneCall size={24} color="#a25530" />
          </div>
          <div style={{ background: "#fff", padding: "16px", borderRadius: "8px", border: "1px solid #e8dfd5", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }} onClick={() => window.location.href = "/admin/customers"}>
            <div>
              <span style={{ fontSize: "11px", color: "#8c796d", fontWeight: 700 }}>총 누적 접수 상담</span>
              <div style={{ fontSize: "20px", fontWeight: 800, color: "#1f2937" }}>{totalLeads}건</div>
            </div>
            <Users size={24} color="#3b82f6" />
          </div>
          <div style={{ background: "#fff", padding: "16px", borderRadius: "8px", border: "1px solid #e8dfd5", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }} onClick={() => window.location.href = "/admin/approvals"}>
            <div>
              <span style={{ fontSize: "11px", color: "#8c796d", fontWeight: 700 }}>관리자 가입 승인 대기</span>
              <div style={{ fontSize: "20px", fontWeight: 800, color: "#d97706" }}>{pendingUsers}명</div>
            </div>
            <ArrowRight size={20} color="#d97706" />
          </div>
        </div>

        <div className="admin-dashboard-grid">
          <section className="admin-stat-card admin-stat-primary">
            <div>
              <span>전체 마커 클릭</span>
              <strong>{totalClicks.toLocaleString("ko-KR")}</strong>
              <small>누적 탐색 이벤트</small>
            </div>
            <BarChart3 size={28} />
          </section>
          <section className="admin-stat-card">
            <span>가장 많이 탐색된 제품</span>
            <strong>{topProduct ? productNames.get(topProduct.productId) ?? topProduct.productId : "아직 데이터 없음"}</strong>
            <small>{topProduct ? `${Number(topProduct.clicks).toLocaleString("ko-KR")}회 클릭` : "사용자 화면에서 마커를 클릭하면 집계됩니다."}</small>
          </section>
          <section className="admin-stat-card">
            <span>활성 쇼룸 장면</span>
            <strong>6개 공간</strong>
            <small>외관 · 현관 · 거실 · 큰방 · 욕실 · 주방</small>
          </section>
        </div>

        <AdminBulkEditPanel onToast={(message, tone = "success") => setToast({ message, tone })} />
      </div>
    </AdminShell>
  );
}

export default function AdminDashboard() {
  return <AdminProtected><DashboardContent /></AdminProtected>;
}
