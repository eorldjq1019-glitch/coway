import { useState, useMemo } from "react";
import { FileImage, UploadCloud, Search, Trash2, Sparkles, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import AdminShell from "./AdminShell";
import { AdminProtected } from "./AdminAuth";
import { sortByDateDesc } from "@/lib/listSort";
import { LIST_SORT_TEXT } from "@/lib/listSortText";
import "./AdminAssetsGallery.css";
import { ASSET_UPLOAD_TEXT, UPLOAD_MAX_BYTES } from "@/lib/assetUploadText";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AssetsGalleryContent({ withoutShell = false }: { withoutShell?: boolean } = {}) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "product" | "scene">("all");
  const [assetType, setAssetType] = useState<"product" | "scene">("product");
  const [entityId, setEntityId] = useState("");
  const [removeBackground, setRemoveBackground] = useState(true);

  const assetsQuery = trpc.adminAssets.list.useQuery({}, { retry: false });
  const uploadMutation = trpc.adminAssets.upload.useMutation({
    onSuccess: (res) => {
      assetsQuery.refetch();
      if (res?.processingError) {
        toast.warning(ASSET_UPLOAD_TEXT.partial(res.processingError));
        return;
      }
      toast.success("이미지가 성공적으로 등록되었습니다.");
    },
    onError: (err) => {
      toast.error(err.message || "이미지 업로드에 실패했습니다.");
    },
  });

  const uploadFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/[.]?(jpeg|jpg|png|webp)$/i.test(file.name) || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("JPG, PNG, WEBP 이미지만 업로드할 수 있습니다.");
      return;
    }
    if (file.size > UPLOAD_MAX_BYTES) {
      toast.error(ASSET_UPLOAD_TEXT.tooLarge);
      return;
    }
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    uploadMutation.mutate({
      assetType,
      entityId,
      fileName: file.name,
      mimeType: file.type as "image/jpeg" | "image/png" | "image/webp",
      byteSize: file.size,
      base64,
      removeBackground: assetType === "product" && removeBackground,
    });
    event.target.value = "";
  };

  const assets = sortByDateDesc(assetsQuery.data ?? [], (a) => a.createdAt);
  const filtered = useMemo(() => {
    return assets.filter((a) => {
      const matchType = typeFilter === "all" || a.assetType === typeFilter;
      const matchSearch =
        !search.trim() ||
        a.fileName.toLowerCase().includes(search.toLowerCase()) ||
        a.entityId.toLowerCase().includes(search.toLowerCase());
      return matchType && matchSearch;
    });
  }, [assets, typeFilter, search]);

  const body = (
    <div className="admin-assets-page">
      <header className="admin-assets-hero">
        <div>
          <h1>이미지 자산 보관함</h1>
          <p>개별 이미지의 AI 배경제거 처리 전용 도구입니다. 제품 카탈로그 전체 이미지는 &quot;제품 관리 → R2 전량 동기화&quot;로 별도 관리됩니다.</p>
        </div>
        <FileImage size={28} color="var(--admin-accent-text)" />
      </header>

      <section style={{ background: "var(--admin-card)", padding: "16px 20px", borderRadius: "8px", border: "1px solid var(--admin-card-border)", marginBottom: "16px", display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: "220px", display: "flex", alignItems: "center", gap: "8px" }}>
          <Search size={15} color="var(--admin-text-muted)" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="파일명 또는 제품/옛 쇼룸 ID 검색..." />
        </div>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as any)} style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--admin-card-border)", background: "var(--admin-bg)", fontSize: "12px" }}>
          <option value="all">전체 유형 ({assets.length})</option>
          <option value="product">제품 투명 이미지</option>
          <option value="scene">옛 쇼룸 배경 이미지</option>
        </select>
        <select aria-label={ASSET_UPLOAD_TEXT.typeLabel} value={assetType} onChange={(e) => setAssetType(e.target.value as "product" | "scene")} style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--admin-card-border)", background: "var(--admin-bg)", fontSize: "12px" }}>
          <option value="product">{ASSET_UPLOAD_TEXT.typeProduct}</option>
          <option value="scene">{ASSET_UPLOAD_TEXT.typeScene}</option>
        </select>
        <Input value={entityId} onChange={(e) => setEntityId(e.target.value)} placeholder={ASSET_UPLOAD_TEXT.entityPlaceholder} aria-label={ASSET_UPLOAD_TEXT.entityLabel} style={{ width: "200px" }} />
        {assetType === "product" && (
          <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
            <input type="checkbox" checked={removeBackground} onChange={(e) => setRemoveBackground(e.target.checked)} /> {ASSET_UPLOAD_TEXT.removeBg}
          </label>
        )}
        <label className="admin-chip-accent" style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", padding: "8px 14px", borderRadius: "6px", fontSize: "12px", fontWeight: 600 }}>
          <UploadCloud size={14} /> {uploadMutation.isPending ? "업로드 중..." : "새 이미지 추가"}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadFile} disabled={uploadMutation.isPending || !entityId.trim()} style={{ display: "none" }} />
        </label>
      </section>

      <div style={{ marginBottom: "8px", fontSize: "11px", color: "var(--admin-text-muted)" }}>{LIST_SORT_TEXT.newestUploaded}</div>

      <div className="admin-assets-grid">
        {filtered.map((asset) => (
          <div className="admin-asset-card" key={asset.id}>
            <div className="admin-asset-img-box">
              <img src={asset.url} alt={asset.fileName} />
            </div>
            <div className="admin-asset-meta">
              <strong className="admin-asset-name" title={asset.fileName} data-user-content="true">{asset.fileName}</strong>
              <span className="admin-asset-sub">{asset.assetType === "product" ? "제품 이미지" : "옛 쇼룸 배경"} · {formatBytes(asset.byteSize)}</span>
              <span style={{ fontSize: "11px", color: "var(--admin-accent-text)", fontWeight: 600 }}>ID: {asset.entityId}</span>
            </div>
          </div>
        ))}
        {assetsQuery.isLoading ? (
          <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: "40px", color: "var(--admin-text-muted)", background: "var(--admin-card)", borderRadius: "8px", border: "1px dashed var(--admin-card-border)" }}>
            {LIST_SORT_TEXT.loading}
          </div>
        ) : assetsQuery.isError ? (
          <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: "40px", color: "var(--admin-danger-text)", background: "var(--admin-card)", borderRadius: "8px", border: "1px dashed var(--admin-card-border)" }}>
            {LIST_SORT_TEXT.loadFail}
          </div>
        ) : !filtered.length ? (
          <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: "40px", color: "var(--admin-text-muted)", background: "var(--admin-card)", borderRadius: "8px", border: "1px dashed var(--admin-card-border)" }}>
            등록된 이미지 자산이 없습니다. (제품 카탈로그 이미지는 여기 표시되지 않습니다 — 제품 관리 화면에서 확인하세요.)
          </div>
        ) : null}
      </div>
    </div>
  );

  if (withoutShell) return body;
  return (
    <AdminShell eyebrow="WORKSPACE" title="이미지 자산 라이브러리">
      {body}
    </AdminShell>
  );
}

export default function AdminAssetsGallery() {
  return (
    <AdminProtected minRole="manager">
      <AssetsGalleryContent />
    </AdminProtected>
  );
}
